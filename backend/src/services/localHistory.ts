import type { LocalRepositoryEntry, RepositoryHistory } from '@git-time-museum/shared';
import { discoverRepositories } from '../git/discover.ts';
import { openRepository } from '../git/openRepository.ts';
import { readHistory, selectBranch, type HistoryOptions } from '../git/readHistory.ts';
import type { DirectoryPolicy } from '../security/directoryPolicy.ts';
import { LruCache } from './lruCache.ts';

export class LocalHistoryService {
  readonly #policy: DirectoryPolicy;
  readonly #cache = new LruCache<RepositoryHistory>(8);

  constructor(policy: DirectoryPolicy) {
    this.#policy = policy;
  }

  list(): Promise<LocalRepositoryEntry[]> {
    return discoverRepositories(this.#policy.roots);
  }

  async open(path: string, options: HistoryOptions = {}): Promise<RepositoryHistory> {
    const repository = await openRepository(path, this.#policy);
    const selection = await selectBranch(repository, options.branch);
    const key = JSON.stringify([
      repository.directory,
      selection.branch,
      selection.commitId,
      options.maxCommits ?? null,
    ]);
    const history = await this.#cache.getOrCreate(key, () =>
      readHistory(repository, selection, options.maxCommits),
    );
    // The branch list can change while the selected branch stays the same.
    return { ...history, branches: selection.branches };
  }
}
