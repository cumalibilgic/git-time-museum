import {
  clampCommitLimit,
  LIMITS,
  walkMainline,
  type CommitRecord,
  type FileChange,
  type GitHubRepositoryRef,
  type Limitation,
  type RepositoryHistory,
} from '@git-time-museum/shared';
import { AppError } from '../errors.ts';
import type { GitHubClient } from './client.ts';
import {
  diffTrees,
  isSubmodule,
  toChange,
  toCommit,
  toNode,
  type CommitNode,
  type GitHubCommit,
  type GitHubFile,
  type GitHubTree,
} from './convert.ts';

const PAGE_SIZE = 100;
const CONCURRENCY = 6;
/** Requests kept aside for the baseline tree and long file lists. */
const RESERVED_REQUESTS = 5;

export interface GitHubOptions {
  readonly branch?: string | undefined;
  readonly maxCommits?: number | undefined;
}

async function mapConcurrently<T, R>(
  items: readonly T[],
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const run = async (): Promise<void> => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await worker(items[index] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, run));
  return results;
}

export class GitHubHistoryReader {
  readonly #client: GitHubClient;
  readonly #base: readonly string[];
  readonly #limitations = new Map<Limitation['code'], Limitation>();

  constructor(client: GitHubClient, ref: GitHubRepositoryRef) {
    this.#client = client;
    this.#base = ['repos', ref.owner, ref.repository];
  }

  async describe(): Promise<{ name: string; url: string; defaultBranch: string }> {
    const { body } = await this.#client.get(this.#base);
    const data = body as { full_name: string; default_branch: string };
    return {
      name: data.full_name,
      url: `https://github.com/${data.full_name}`,
      defaultBranch: data.default_branch,
    };
  }

  async read(options: GitHubOptions): Promise<RepositoryHistory> {
    const about = await this.describe();
    const branch = options.branch ?? about.defaultBranch;
    const branches = await this.#branches(branch);
    const requested = clampCommitLimit(
      options.maxCommits,
      this.#client.hasToken
        ? LIMITS.githubDefaultCommitsWithToken
        : LIMITS.githubDefaultCommitsAnonymous,
      LIMITS.githubMaxCommits,
    );
    const nodes = await this.#mainline(branch, requested);
    const commits = await this.#details(nodes);

    const olderParent = commits[0]?.parents[0];
    let baseline: RepositoryHistory['baseline'] = null;
    if (olderParent !== undefined) {
      baseline = { commitId: olderParent, files: await this.#tree(olderParent) };
      this.#limit(
        'history-window',
        `Only the latest ${commits.length} mainline commits are loaded, because every commit ` +
          'needs its own GitHub API request. Files that existed earlier are shown without ' +
          'their first commit.',
      );
    }

    return {
      schemaVersion: 1,
      name: about.name,
      source: { kind: 'github', location: about.url },
      branch,
      branches,
      commits,
      baseline,
      hasOlderCommits: olderParent !== undefined,
      limitations: [...this.#limitations.values()],
      provenance: [
        { data: 'Commits, order and merges', origin: 'GitHub REST API: commits (first parents)' },
        { data: 'File changes and renames', origin: 'GitHub REST API: single commit' },
        { data: 'Files before the first loaded commit', origin: 'GitHub REST API: git trees' },
        { data: 'Branches', origin: 'GitHub REST API: branches' },
      ],
    };
  }

  #limit(code: Limitation['code'], message: string): void {
    if (!this.#limitations.has(code)) this.#limitations.set(code, { code, message });
  }

  async #branches(selected: string): Promise<string[]> {
    const names = new Set([selected]);
    const pages = LIMITS.githubMaxBranches / PAGE_SIZE;
    for (let page = 1; page <= pages; page += 1) {
      const { body, hasNextPage } = await this.#client.get([...this.#base, 'branches'], {
        per_page: PAGE_SIZE,
        page,
      });
      for (const branch of body as { name: string }[]) names.add(branch.name);
      if (!hasNextPage) return [...names];
    }
    this.#limit(
      'branches-truncated',
      `Only the first ${LIMITS.githubMaxBranches} branches are listed.`,
    );
    return [...names];
  }

  /**
   * The commit list contains every reachable commit, merged branches included,
   * so pages are read until enough first parents have been found.
   */
  async #mainline(branch: string, limit: number): Promise<CommitNode[]> {
    const maxPages = this.#client.hasToken ? 30 : 5;
    const nodes: CommitNode[] = [];
    let head: string | undefined;
    for (let page = 1; page <= maxPages; page += 1) {
      const { body, hasNextPage } = await this.#client.get([...this.#base, 'commits'], {
        sha: branch,
        per_page: PAGE_SIZE,
        page,
      });
      nodes.push(...(body as GitHubCommit[]).map(toNode));
      head ??= nodes[0]?.id;
      if (head === undefined) break;
      const { commits } = walkMainline(nodes, head, limit);
      if (commits.length >= limit || !hasNextPage) break;
    }
    if (head === undefined) {
      throw new AppError(422, 'EMPTY_REPOSITORY', 'This repository does not have any commits.');
    }

    let budget = limit;
    if (this.#client.remaining !== null) {
      budget = Math.min(limit, this.#client.remaining - RESERVED_REQUESTS);
      if (budget < 1) throw this.#client.rateLimitError();
    }
    return walkMainline(nodes, head, budget).commits;
  }

  async #details(nodes: readonly CommitNode[]): Promise<CommitRecord[]> {
    return mapConcurrently(nodes, async (node) => {
      const files: GitHubFile[] = [];
      for (let page = 1; ; page += 1) {
        const { body, hasNextPage } = await this.#client.get([...this.#base, 'commits', node.id], {
          per_page: PAGE_SIZE * 3,
          page,
        });
        files.push(...((body as GitHubCommit).files ?? []));
        if (!hasNextPage) break;
      }
      if (files.length >= LIMITS.githubMaxFilesPerCommit) return this.#compareTrees(node);

      const changes: FileChange[] = [];
      for (const file of files) {
        if (isSubmodule(file)) {
          this.#limit(
            'submodules-skipped',
            'Submodules point to other repositories and are not shown as exhibits.',
          );
          continue;
        }
        const change = toChange(file);
        if (change) changes.push(change);
      }
      return toCommit(node.source, changes, 'complete');
    });
  }

  /** GitHub cuts very long file lists, so derive additions and removals from the trees. */
  async #compareTrees(node: CommitNode): Promise<CommitRecord> {
    const parent = node.parents[0];
    const before = parent === undefined ? [] : await this.#tree(parent);
    const changes = diffTrees(before, await this.#tree(node.id));
    this.#limit(
      'commit-detail-partial',
      `GitHub lists at most ${LIMITS.githubMaxFilesPerCommit} files per commit. For larger ` +
        'commits, additions and removals come from the trees and modifications are unknown.',
    );
    return toCommit(node.source, changes, 'partial');
  }

  async #tree(commitId: string): Promise<string[]> {
    const { body } = await this.#client.get([...this.#base, 'git', 'trees', commitId], {
      recursive: 1,
    });
    const { truncated, tree } = body as GitHubTree;
    if (truncated) {
      this.#limit(
        'tree-truncated',
        'GitHub returned an incomplete file tree because the repository is too large. ' +
          'Some files are missing. Clone it and open it locally for the full museum.',
      );
    }
    return tree.filter((entry) => entry.type === 'blob').map((entry) => entry.path);
  }
}
