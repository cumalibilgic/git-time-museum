import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.ts';
import { createServer } from '../src/server.ts';
import { createSandbox, TestRepository } from './testRepository.ts';

const sandbox = createSandbox();
let app: FastifyInstance;
let repository: TestRepository;

beforeAll(async () => {
  repository = new TestRepository(`${sandbox.path}/repo`);
  repository.write('a.txt', 'a').commit('first');
  app = await createServer({
    config: loadConfig(['--allow', sandbox.path], { GITHUB_TOKEN: 'super-secret' }),
  });
});
afterAll(async () => {
  await app.close();
  sandbox.dispose();
});

const local = { host: 'localhost:4310' };

describe('HTTP API', () => {
  it('reports the status without exposing the token', async () => {
    const response = await app.inject({ url: '/api/status', headers: local });
    expect(response.json()).toMatchObject({ githubTokenConfigured: true });
    expect(response.body).not.toContain('super-secret');
    expect(response.headers['content-security-policy']).toContain("default-src 'self'");
  });

  it('opens an allowed repository', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/local/open',
      headers: { ...local, origin: 'http://localhost:4310' },
      payload: { path: repository.path },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ name: 'repo', branch: 'main' });
  });

  it.each([
    [{ host: 'evil.example' }, 'HOST_NOT_ALLOWED'],
    [{ ...local, origin: 'https://evil.example' }, 'ORIGIN_NOT_ALLOWED'],
    [{ ...local, origin: 'http://localhost:9999' }, 'ORIGIN_NOT_ALLOWED'],
    [{ ...local, origin: 'null' }, 'ORIGIN_NOT_ALLOWED'],
    [{ ...local, 'sec-fetch-site': 'cross-site' }, 'ORIGIN_NOT_ALLOWED'],
  ])('rejects foreign requests %o', async (headers, code) => {
    const response = await app.inject({ url: '/api/status', headers });
    expect(response.statusCode).toBe(403);
    expect(response.json()).toMatchObject({ error: { code } });
  });

  it('validates request bodies and unknown routes', async () => {
    const invalid = await app.inject({
      method: 'POST',
      url: '/api/local/open',
      headers: local,
      payload: { path: 5, maxCommits: 'many' },
    });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json()).toMatchObject({ error: { code: 'INVALID_REQUEST' } });
    const missing = await app.inject({ url: '/api/nothing', headers: local });
    expect(missing.statusCode).toBe(404);
  });
});

describe('configuration', () => {
  it('allows no directory by default', () => {
    expect(loadConfig([], {})).toMatchObject({ allowedDirectories: [], port: 4310 });
  });

  it('collects directories from flags and environment', () => {
    const config = loadConfig(['--repo', 'a', '--allow', 'b', '--allow', 'c'], {
      GTM_ALLOWED_ROOTS: '["d"]',
    });
    expect(config.allowedDirectories).toEqual(['a', 'b', 'c', 'd']);
    expect(config.startupRepository).toBe('a');
  });

  it('rejects malformed values', () => {
    expect(() => loadConfig(['--port', 'abc'], {})).toThrow(/port/);
    expect(() => loadConfig([], { GTM_ALLOWED_ROOTS: 'C:\\code' })).toThrow(/JSON/);
  });
});
