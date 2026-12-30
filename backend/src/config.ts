import { parseArgs } from 'node:util';

export interface Config {
  readonly port: number;
  /** Directories the user explicitly allowed, exactly as they were given. */
  readonly allowedDirectories: readonly string[];
  readonly startupRepository: string | null;
  readonly githubToken: string | null;
  /** Show the museum in the default browser after the start. */
  readonly openBrowser: boolean;
  readonly help: boolean;
}

export const USAGE = `Git Time Museum

Usage: npm start -- [options]

  --repo <path>    Allow and preselect one local Git repository
  --allow <path>   Allow every repository below a directory (repeatable)
  --port <number>  Port on 127.0.0.1 (default 4310)
  --open           Open the museum in your browser
  --help           Show this message

Environment:
  GTM_ALLOWED_ROOTS  JSON array of directories, same effect as --allow
  GTM_PORT           Same as --port
  GITHUB_TOKEN       Optional token, sent to api.github.com only
`;

function parseRoots(value: string | undefined): string[] {
  if (!value) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error('GTM_ALLOWED_ROOTS must be a JSON array of paths, e.g. ["/home/me/code"]');
  }
  if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === 'string')) {
    throw new Error('GTM_ALLOWED_ROOTS must be a JSON array of paths, e.g. ["/home/me/code"]');
  }
  return parsed;
}

export function loadConfig(argv: readonly string[], env: NodeJS.ProcessEnv): Config {
  const { values } = parseArgs({
    args: [...argv],
    options: {
      repo: { type: 'string' },
      allow: { type: 'string', multiple: true },
      port: { type: 'string' },
      open: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  });
  const port = Number(values.port ?? env['GTM_PORT'] ?? 4310);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid port number');

  return {
    port,
    allowedDirectories: [
      ...(values.repo ? [values.repo] : []),
      ...(values.allow ?? []),
      ...parseRoots(env['GTM_ALLOWED_ROOTS']),
    ],
    startupRepository: values.repo ?? null,
    githubToken: env['GITHUB_TOKEN']?.trim() || null,
    openBrowser: values.open,
    help: values.help,
  };
}
