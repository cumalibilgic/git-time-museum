import { tmpdir } from 'node:os';
import { join } from 'node:path';

const APP_PORT = 4395;
const PAGES_PORT = 4396;

export const E2E = {
  appPort: APP_PORT,
  pagesPort: PAGES_PORT,
  appUrl: `http://127.0.0.1:${APP_PORT}`,
  /** The static build below a project path, as on GitHub Pages. */
  pagesUrl: `http://127.0.0.1:${PAGES_PORT}/git-time-museum/`,
  /** Recreated on every run. */
  sandbox: join(tmpdir(), 'git-time-museum-e2e'),
} as const;

export const SANDBOX = {
  allowed: join(E2E.sandbox, 'code'),
  repository: join(E2E.sandbox, 'code', 'lighthouse'),
  outside: join(E2E.sandbox, 'outside', 'secret'),
} as const;
