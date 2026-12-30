import type {
  ApiErrorBody,
  LocalRepositoryEntry,
  RepositoryHistory,
  ServerStatus,
} from '@git-time-museum/shared';

export class RequestError extends Error {
  readonly hint: string | undefined;

  constructor(message: string, hint?: string) {
    super(message);
    this.name = 'RequestError';
    this.hint = hint;
  }
}

/** True for the GitHub Pages build, which has no server. */
export const isStaticBuild = import.meta.env.MODE === 'pages';

export interface OpenOptions {
  readonly branch?: string | undefined;
  readonly maxCommits?: number | undefined;
}

async function request<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      ...(body === undefined
        ? {}
        : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new RequestError(
      'The local server is not reachable.',
      'Start it with "npm start" and try again.',
    );
  }
  const isJson = response.headers.get('content-type')?.includes('application/json') ?? false;
  const data: unknown = isJson ? await response.json() : null;
  if (response.ok && data !== null) return data as T;
  const failure = data as ApiErrorBody | null;
  throw new RequestError(
    failure?.error.message ?? `The server answered with status ${response.status}.`,
    failure?.error.hint,
  );
}

export const fetchStatus = (signal?: AbortSignal): Promise<ServerStatus> =>
  request('/api/status', undefined, signal);

export const fetchLocalRepositories = async (
  signal?: AbortSignal,
): Promise<LocalRepositoryEntry[]> => {
  const { repositories } = await request<{ repositories: LocalRepositoryEntry[] }>(
    '/api/local/repositories',
    undefined,
    signal,
  );
  return repositories;
};

export const openLocal = (
  path: string,
  options: OpenOptions = {},
  signal?: AbortSignal,
): Promise<RepositoryHistory> => request('/api/local/open', { path, ...options }, signal);

export const openGitHub = (
  url: string,
  options: OpenOptions = {},
  signal?: AbortSignal,
): Promise<RepositoryHistory> => request('/api/github/open', { url, ...options }, signal);

/** The demo is part of the application and needs neither server nor network. */
export async function openDemo(): Promise<RepositoryHistory> {
  const module = await import('../../../demo/ocean-research-platform.json');
  return module.default as RepositoryHistory;
}
