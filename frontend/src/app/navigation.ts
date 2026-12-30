import { parseGitHubUrl } from '@git-time-museum/shared';
import type { OpenOptions } from '../data/api.ts';

export type Source =
  | { readonly kind: 'demo' }
  | { readonly kind: 'local'; readonly path: string }
  | { readonly kind: 'github'; readonly url: string };

/** What the address bar and the browser history remember about a museum. */
export interface Visit {
  readonly source: Source;
  readonly options: OpenOptions;
}

const SOURCE_KEYS = ['demo', 'github', 'local'];

function isText(value: unknown): value is string {
  return typeof value === 'string' && value !== '';
}

/**
 * Restores a visit after a reload, a step back or from a link. A local path is
 * kept in the state of the browser history only, never in the address.
 */
export function readVisit(search: string, state: unknown): Visit | null {
  const parameters = new URLSearchParams(search);
  const saved = (typeof state === 'object' && state !== null ? state : {}) as Record<string, unknown>;
  const options: OpenOptions = {
    ...(isText(saved['branch']) ? { branch: saved['branch'] } : {}),
    ...(typeof saved['maxCommits'] === 'number' ? { maxCommits: saved['maxCommits'] } : {}),
  };
  if (parameters.has('demo')) return { source: { kind: 'demo' }, options: {} };
  const github = parseGitHubUrl(`https://github.com/${parameters.get('github') ?? ''}`);
  if (github) {
    return {
      source: { kind: 'github', url: `https://github.com/${github.owner}/${github.repository}` },
      options,
    };
  }
  if (parameters.has('local') && isText(saved['path'])) {
    return { source: { kind: 'local', path: saved['path'] }, options };
  }
  return null;
}

/** The address of a visit. Settings such as `quality` stay as they are. */
export function describeVisit(visit: Visit | null, search: string): { search: string; state: unknown } {
  const parameters = new URLSearchParams(search);
  for (const key of SOURCE_KEYS) parameters.delete(key);
  const rest = parameters.toString();
  if (!visit) return { search: rest ? `?${rest}` : '', state: null };
  const { source, options } = visit;
  const github = source.kind === 'github' ? parseGitHubUrl(source.url) : null;
  const key = github ? `github=${github.owner}/${github.repository}` : source.kind;
  return {
    search: `?${[key, rest].filter(Boolean).join('&')}`,
    state: { ...options, ...(source.kind === 'local' ? { path: source.path } : {}) },
  };
}
