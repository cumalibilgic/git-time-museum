import type { FastifyInstance } from 'fastify';
import type { ServerStatus } from '@git-time-museum/shared';
import type { GitHubHistoryService } from '../services/githubHistory.ts';
import type { LocalHistoryService } from '../services/localHistory.ts';

export interface ApiDependencies {
  readonly status: ServerStatus;
  readonly local: LocalHistoryService;
  readonly github: GitHubHistoryService;
}

const options = {
  branch: { type: 'string', minLength: 1, maxLength: 500 },
  maxCommits: { type: 'integer', minimum: 1 },
} as const;

interface OpenOptions {
  branch?: string;
  maxCommits?: number;
}

export function registerApi(app: FastifyInstance, dependencies: ApiDependencies): void {
  app.get('/api/status', () => dependencies.status);

  app.get('/api/local/repositories', async () => ({
    repositories: await dependencies.local.list(),
  }));

  app.post<{ Body: OpenOptions & { path: string } }>(
    '/api/local/open',
    {
      schema: {
        body: {
          type: 'object',
          required: ['path'],
          additionalProperties: false,
          properties: { path: { type: 'string', minLength: 1, maxLength: 4096 }, ...options },
        },
      },
    },
    ({ body }) => dependencies.local.open(body.path, body),
  );

  app.post<{ Body: OpenOptions & { url: string } }>(
    '/api/github/open',
    {
      schema: {
        body: {
          type: 'object',
          required: ['url'],
          additionalProperties: false,
          properties: { url: { type: 'string', minLength: 1, maxLength: 300 }, ...options },
        },
      },
    },
    ({ body }) => dependencies.github.open(body.url, body),
  );
}
