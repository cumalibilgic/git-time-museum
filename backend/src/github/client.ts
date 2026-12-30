import { AppError } from '../errors.ts';

const API_ORIGIN = 'https://api.github.com';
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 20_000;

export interface GitHubResponse {
  readonly body: unknown;
  readonly hasNextPage: boolean;
}

/** Minimal read-only client that can only ever talk to api.github.com. */
export class GitHubClient {
  readonly #token: string | null;
  readonly #fetch: typeof fetch;
  /** Requests left in the current window, as last reported by GitHub. */
  remaining: number | null = null;
  #resetAt: Date | null = null;

  constructor(token: string | null, fetchImplementation: typeof fetch = fetch) {
    this.#token = token;
    this.#fetch = fetchImplementation;
  }

  get hasToken(): boolean {
    return this.#token !== null;
  }

  async get(
    segments: readonly string[],
    query: Readonly<Record<string, string | number>> = {},
  ): Promise<GitHubResponse> {
    const url = new URL(API_ORIGIN);
    url.pathname = segments.map(encodeURIComponent).join('/');
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, String(value));

    let response = await this.#request(url);
    if (response.status >= 500) response = await this.#request(url);
    if (!response.ok) throw await this.#explain(response);
    return {
      body: await response.json(),
      hasNextPage: /<[^>]+>;\s*rel="next"/.test(response.headers.get('link') ?? ''),
    };
  }

  async #request(start: URL): Promise<Response> {
    let url = start;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      let response: Response;
      try {
        response = await this.#fetch(url, {
          headers: {
            Accept: 'application/vnd.github+json',
            'User-Agent': 'git-time-museum',
            'X-GitHub-Api-Version': '2022-11-28',
            ...(this.#token ? { Authorization: `Bearer ${this.#token}` } : {}),
          },
          // Renamed repositories redirect. Follow by hand to keep the host fixed.
          redirect: 'manual',
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch {
        throw new AppError(
          502,
          'GITHUB_UNREACHABLE',
          'GitHub could not be reached.',
          'Check your internet connection and try again.',
        );
      }
      this.#readRateLimit(response.headers);
      const location = response.headers.get('location');
      if (response.status < 300 || response.status >= 400 || !location) return response;
      url = new URL(location, url);
      if (url.origin !== API_ORIGIN) break;
    }
    throw new AppError(502, 'GITHUB_REDIRECT', 'GitHub returned an unexpected redirect.');
  }

  #readRateLimit(headers: Headers): void {
    const remaining = headers.get('x-ratelimit-remaining');
    const reset = headers.get('x-ratelimit-reset');
    if (remaining !== null) this.remaining = Number(remaining);
    if (reset !== null) this.#resetAt = new Date(Number(reset) * 1000);
  }

  rateLimitError(): AppError {
    const when = this.#resetAt
      ? `The limit resets at ${this.#resetAt.toISOString().slice(11, 16)} UTC.`
      : 'Wait a while and try again.';
    return new AppError(
      429,
      'GITHUB_RATE_LIMITED',
      `The GitHub API request limit has been reached. ${when}`,
      this.hasToken ? undefined : 'Set GITHUB_TOKEN on the server for a higher limit.',
    );
  }

  async #explain(response: Response): Promise<AppError> {
    await response.body?.cancel();
    const { status } = response;
    const limited =
      status === 429 ||
      (status === 403 && (this.remaining === 0 || response.headers.has('retry-after')));
    if (limited) return this.rateLimitError();
    switch (status) {
      case 401:
        return new AppError(502, 'GITHUB_TOKEN_REJECTED', 'GitHub rejected the configured token.');
      case 403:
      case 451:
        return new AppError(403, 'GITHUB_FORBIDDEN', 'GitHub does not allow access to this data.');
      case 404:
      case 422:
        return new AppError(
          404,
          'GITHUB_NOT_FOUND',
          'This repository or branch was not found on GitHub.',
          this.hasToken
            ? 'Check the address and whether the configured token has access.'
            : 'Check the address. Private repositories need a GITHUB_TOKEN on the server.',
        );
      case 409:
        return new AppError(422, 'EMPTY_REPOSITORY', 'This repository does not have any commits.');
      default:
        return new AppError(502, 'GITHUB_ERROR', `GitHub answered with status ${status}.`);
    }
  }
}
