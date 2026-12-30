import { parseGitHubUrl, type RepositoryHistory } from '@git-time-museum/shared';
import { AppError } from '../errors.ts';
import type { GitHubClient } from '../github/client.ts';
import { GitHubHistoryReader, type GitHubOptions } from '../github/readHistory.ts';

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_SIZE = 8;

/** Loads public (or token-authorised) repositories, caching results to save requests. */
export class GitHubHistoryService {
  readonly #client: GitHubClient;
  readonly #cache = new Map<string, { history: RepositoryHistory; expires: number }>();

  constructor(client: GitHubClient) {
    this.#client = client;
  }

  async open(url: string, options: GitHubOptions = {}): Promise<RepositoryHistory> {
    const ref = parseGitHubUrl(url);
    if (!ref) {
      throw new AppError(
        400,
        'INVALID_GITHUB_URL',
        'This is not a GitHub repository address.',
        'Use the form https://github.com/owner/repository',
      );
    }
    const key = JSON.stringify([
      ref.owner.toLowerCase(),
      ref.repository.toLowerCase(),
      options.branch ?? null,
      options.maxCommits ?? null,
    ]);
    const cached = this.#cache.get(key);
    if (cached && cached.expires > Date.now()) return cached.history;

    const history = await new GitHubHistoryReader(this.#client, ref).read(options);
    this.#cache.delete(key);
    this.#cache.set(key, { history, expires: Date.now() + CACHE_TTL_MS });
    if (this.#cache.size > CACHE_SIZE) {
      const oldest = this.#cache.keys().next().value;
      if (oldest !== undefined) this.#cache.delete(oldest);
    }
    return history;
  }
}
