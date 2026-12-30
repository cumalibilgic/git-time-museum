import { existsSync } from 'node:fs';
import { realpath } from 'node:fs/promises';
import { resolve } from 'node:path';
import fastifyStatic from '@fastify/static';
import type { ApiErrorBody } from '@git-time-museum/shared';
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import type { Config } from './config.ts';
import { AppError } from './errors.ts';
import { GitHubClient } from './github/client.ts';
import { registerApi } from './routes/api.ts';
import { DirectoryPolicy } from './security/directoryPolicy.ts';
import { registerRequestGuard } from './security/requestGuard.ts';
import { GitHubHistoryService } from './services/githubHistory.ts';
import { LocalHistoryService } from './services/localHistory.ts';

export interface ServerOptions {
  readonly config: Config;
  /** Directory with the built frontend; skipped when it does not exist. */
  readonly staticDirectory?: string;
  readonly fetch?: typeof fetch;
}

export async function createServer(options: ServerOptions): Promise<FastifyInstance> {
  const { config, staticDirectory } = options;
  const policy = await DirectoryPolicy.create(config.allowedDirectories);
  const app = Fastify({ logger: false, bodyLimit: 16 * 1024 });

  registerRequestGuard(app, config.devOrigin);

  app.setErrorHandler<FastifyError | AppError>((error, _request, reply) => {
    let body: ApiErrorBody;
    let status = 500;
    if (error instanceof AppError) {
      status = error.status;
      body = {
        error: {
          code: error.code,
          message: error.message,
          ...(error.hint ? { hint: error.hint } : {}),
        },
      };
    } else if (error.statusCode !== undefined && error.statusCode < 500) {
      status = error.statusCode;
      body = { error: { code: 'INVALID_REQUEST', message: 'The request is not valid.' } };
    } else {
      // Details stay in the terminal: they may contain local paths.
      console.error(`Unexpected error: ${error.stack ?? error.message}`);
      body = {
        error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. See the server output.' },
      };
    }
    return reply.status(status).send(body);
  });
  app.setNotFoundHandler((_request, reply) =>
    reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Not found.' } }),
  );

  registerApi(app, {
    status: {
      name: 'git-time-museum',
      allowedRoots: policy.roots,
      startupRepository: config.startupRepository
        ? await realpath(resolve(config.startupRepository))
        : null,
      githubTokenConfigured: config.githubToken !== null,
    },
    local: new LocalHistoryService(policy),
    github: new GitHubHistoryService(new GitHubClient(config.githubToken, options.fetch)),
  });

  if (staticDirectory && existsSync(staticDirectory)) {
    await app.register(fastifyStatic, { root: staticDirectory });
  }
  return app;
}
