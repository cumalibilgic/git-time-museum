import { Timeline } from '@git-time-museum/shared';
import { describe, expect, it } from 'vitest';
import { GitHubClient } from '../src/github/client.ts';
import type { GitHubCommit, GitHubFile } from '../src/github/convert.ts';
import { GitHubHistoryService } from '../src/services/githubHistory.ts';

type Handler = (url: URL, init: RequestInit | undefined) => Response | undefined;

const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), init);

function commit(sha: string, parents: string[], files: GitHubFile[]): GitHubCommit {
  return {
    sha,
    parents: parents.map((parent) => ({ sha: parent })),
    commit: {
      message: `${sha}\n\nbody`,
      author: { name: 'Someone', date: '2024-01-01T00:00:00Z' },
      committer: { date: '2024-01-01T00:00:00Z' },
    },
    files,
  };
}

const commits = [
  commit('d', ['c', 'side'], [{ filename: 'merged.ts', status: 'added', additions: 1, deletions: 0 }]),
  commit('side', ['b'], [{ filename: 'merged.ts', status: 'added' }]),
  commit('c', ['b'], [{ filename: 'new.md', previous_filename: 'old.md', status: 'renamed' }]),
  commit('b', ['a'], [{ filename: 'old.md', status: 'modified' }]),
  commit('a', [], [{ filename: 'old.md', status: 'added' }]),
];

function fakeGitHub(overrides: Handler = () => undefined) {
  const requests: { url: URL; init: RequestInit | undefined }[] = [];
  const fetchFake = ((input: URL, init?: RequestInit) => {
    const url = new URL(input);
    requests.push({ url, init });
    const custom = overrides(url, init);
    if (custom) return Promise.resolve(custom);
    const path = url.pathname.replace('/repos/owner/repo', '');
    if (path === '') return Promise.resolve(json({ full_name: 'owner/repo', default_branch: 'main' }));
    if (path === '/branches') return Promise.resolve(json([{ name: 'dev' }, { name: 'main' }]));
    if (path === '/commits') {
      return Promise.resolve(json(commits.map((item) => ({ ...item, files: undefined }))));
    }
    if (path.startsWith('/commits/')) {
      return Promise.resolve(json(commits.find((c) => c.sha === path.slice(9))));
    }
    if (path.startsWith('/git/trees/')) {
      return Promise.resolve(
        json({
          truncated: false,
          tree: [
            { path: 'docs', type: 'tree' },
            { path: 'old.md', type: 'blob' },
            { path: 'vendor/lib', type: 'commit' },
          ],
        }),
      );
    }
    return Promise.resolve(new Response('{}', { status: 404 }));
  }) as typeof fetch;
  return { fetch: fetchFake, requests };
}

const open = (github: { fetch: typeof fetch }, options = {}, token: string | null = null) =>
  new GitHubHistoryService(new GitHubClient(token, github.fetch)).open(
    'https://github.com/owner/repo',
    options,
  );

describe('GitHub history', () => {
  it('converts the API responses to the common model', async () => {
    const history = await open(fakeGitHub());
    expect(history.commits.map((c) => c.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(history.commits[3]).toMatchObject({ subject: 'd', parents: ['c', 'side'] });
    expect(history).toMatchObject({ name: 'owner/repo', branch: 'main', limitations: [] });
    const timeline = new Timeline(history);
    expect([...timeline.snapshot(3).files.keys()].sort()).toEqual(['merged.ts', 'new.md']);
  });

  it('uses the tree before the window as baseline', async () => {
    const history = await open(fakeGitHub(), { maxCommits: 2 });
    expect(history.commits.map((c) => c.id)).toEqual(['c', 'd']);
    expect(history.baseline).toEqual({ commitId: 'b', files: ['old.md'] });
    expect(history.limitations.map((l) => l.code)).toEqual(['history-window']);
  });

  it('reports truncated trees', async () => {
    const github = fakeGitHub((url) =>
      url.pathname.includes('/git/trees/') ? json({ truncated: true, tree: [] }) : undefined,
    );
    const history = await open(github, { maxCommits: 1 });
    expect(history.limitations.map((l) => l.code)).toContain('tree-truncated');
  });

  it('follows pagination of the commit list', async () => {
    const github = fakeGitHub((url) => {
      if (!url.pathname.endsWith('/commits')) return undefined;
      const page = Number(url.searchParams.get('page'));
      const slice = commits.slice((page - 1) * 2, page * 2);
      const link = '<https://api.github.com/next>; rel="next"';
      return json(slice, page < 3 ? { headers: { link } } : {});
    });
    expect((await open(github)).commits.map((c) => c.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('falls back to tree comparison for cut file lists', async () => {
    const files = Array.from({ length: 3000 }, (_, i) => ({ filename: `f${i}`, status: 'added' }));
    const github = fakeGitHub((url) => {
      if (url.pathname.endsWith('/commits/d')) return json(commit('d', ['c'], files));
      if (url.pathname.endsWith('/trees/d')) {
        return json({ truncated: false, tree: [{ path: 'only.ts', type: 'blob' }] });
      }
      return undefined;
    });
    const history = await open(github);
    expect(history.commits[3]?.detail).toBe('partial');
    expect(history.commits[3]?.changes).toEqual([
      { kind: 'delete', path: 'old.md' },
      { kind: 'add', path: 'only.ts' },
    ]);
    expect(history.limitations.map((l) => l.code)).toContain('commit-detail-partial');
  });

  it('shrinks the window to the remaining request budget', async () => {
    const github = fakeGitHub((url) =>
      url.pathname.endsWith('/commits')
        ? json(commits, { headers: { 'x-ratelimit-remaining': '7' } })
        : undefined,
    );
    expect((await open(github)).commits.map((c) => c.id)).toEqual(['c', 'd']);
  });

  it.each([
    [403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1700000000' }, 'GITHUB_RATE_LIMITED'],
    [404, {}, 'GITHUB_NOT_FOUND'],
    [401, {}, 'GITHUB_TOKEN_REJECTED'],
    [503, {}, 'GITHUB_ERROR'],
  ])('explains status %i', async (status, headers, code) => {
    const github = fakeGitHub(() => new Response('{}', { status, headers: new Headers(Object.entries(headers)) }));
    await expect(open(github)).rejects.toMatchObject({ code });
  });

  it('explains network failures', async () => {
    const failing = (() => Promise.reject(new TypeError('offline'))) as typeof fetch;
    await expect(open({ fetch: failing })).rejects.toMatchObject({ code: 'GITHUB_UNREACHABLE' });
  });

  it('never sends the token or a request to another host', async () => {
    const github = fakeGitHub(
      () => new Response(null, { status: 301, headers: { location: 'https://evil.example/' } }),
    );
    await expect(open(github, {}, 'secret')).rejects.toMatchObject({ code: 'GITHUB_REDIRECT' });
    expect(github.requests.map((request) => request.url.origin)).toEqual(['https://api.github.com']);
  });

  it('validates the address before any request is made', async () => {
    const github = fakeGitHub();
    const service = new GitHubHistoryService(new GitHubClient(null, github.fetch));
    await expect(service.open('https://evil.example/a/b')).rejects.toMatchObject({
      code: 'INVALID_GITHUB_URL',
    });
    expect(github.requests).toHaveLength(0);
  });

  it('answers repeated requests from the cache', async () => {
    const github = fakeGitHub();
    const service = new GitHubHistoryService(new GitHubClient(null, github.fetch));
    await service.open('https://github.com/owner/repo');
    const count = github.requests.length;
    await service.open('https://github.com/owner/repo');
    expect(github.requests).toHaveLength(count);
  });
});
