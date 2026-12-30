import {
  clampCommitLimit,
  LIMITS,
  type Baseline,
  type CommitRecord,
  type Limitation,
  type RepositoryHistory,
} from '@git-time-museum/shared';
import { AppError } from '../errors.ts';
import type { LocalRepository } from './openRepository.ts';
import { LOG_ARGUMENTS, parseLog, parseTree } from './parseLog.ts';
import { runGit } from './runGit.ts';

export interface HistoryOptions {
  readonly branch?: string | undefined;
  readonly maxCommits?: number | undefined;
}

export interface BranchSelection {
  readonly branch: string;
  readonly branches: readonly string[];
  readonly commitId: string;
}

const DETACHED = '(detached HEAD)';

export async function selectBranch(
  repository: LocalRepository,
  requested: string | undefined,
): Promise<BranchSelection> {
  const { directory } = repository;
  const output = await runGit(directory, [
    'for-each-ref',
    '--format=%(refname)%09%(objectname)',
    'refs/heads',
    'refs/remotes',
  ]);
  const heads = new Map<string, string>();
  for (const line of output.split('\n')) {
    const [ref = '', id = ''] = line.split('\t');
    if (ref === '' || /^refs\/remotes\/[^/]+\/HEAD$/.test(ref)) continue;
    heads.set(ref.replace(/^refs\/(?:heads|remotes)\//, ''), id);
  }

  const current = await runGit(directory, ['symbolic-ref', '--quiet', '--short', 'HEAD'])
    .then((name) => name.trim())
    .catch(() => null);
  if (current === null) {
    const id = await runGit(directory, ['rev-parse', '--verify', 'HEAD^{commit}'])
      .then((value) => value.trim())
      .catch(() => null);
    if (id) heads.set(DETACHED, id);
  }

  if (heads.size === 0) {
    throw new AppError(422, 'EMPTY_REPOSITORY', 'This repository does not have any commits yet.');
  }
  const branches = [...heads.keys()];
  const preferred = current ?? DETACHED;
  const branch = requested ?? (heads.has(preferred) ? preferred : (branches[0] ?? ''));
  // Only ids reported by Git itself are passed on, never the requested name.
  const commitId = heads.get(branch);
  if (commitId === undefined) {
    throw new AppError(404, 'BRANCH_NOT_FOUND', 'This branch does not exist in the repository.');
  }
  return { branch, branches, commitId };
}

export async function readHistory(
  repository: LocalRepository,
  selection: BranchSelection,
  maxCommits: number | undefined,
): Promise<RepositoryHistory> {
  const { directory } = repository;
  const limit = clampCommitLimit(maxCommits, LIMITS.localDefaultCommits, LIMITS.localMaxCommits);
  const [log, shallow] = await Promise.all([
    runGit(directory, [...LOG_ARGUMENTS, `--max-count=${limit}`, selection.commitId, '--']),
    runGit(directory, ['rev-parse', '--is-shallow-repository']),
  ]);
  const parsed = parseLog(log);
  // `git log --first-parent` prints the parent chain from the tip downwards.
  const commits: CommitRecord[] = parsed.commits.reverse();
  const limitations: Limitation[] = [];

  const readTree = async (id: string): Promise<string[]> =>
    parseTree(await runGit(directory, ['ls-tree', '-r', '-z', '--full-tree', id]));

  let baseline: Baseline | null = null;
  const oldest = commits[0];
  const olderParent = oldest?.parents[0];
  if (oldest && olderParent !== undefined) {
    baseline = { commitId: olderParent, files: await readTree(olderParent) };
    limitations.push({
      code: 'history-window',
      message:
        `Only the latest ${commits.length} mainline commits are loaded. ` +
        'Files that existed earlier are shown without their first commit.',
    });
  } else if (oldest && shallow.trim() === 'true') {
    // The oldest commit of a shallow clone looks like a root commit but is not:
    // its files existed before, so they must not be presented as newly added.
    baseline = { commitId: oldest.id, files: await readTree(oldest.id) };
    commits[0] = { ...oldest, changes: [], detail: 'unknown' };
    limitations.push({
      code: 'shallow-clone',
      message: 'This is a shallow clone. History before its oldest commit is not available.',
    });
  }
  if (parsed.submoduleChanges > 0) {
    limitations.push({
      code: 'submodules-skipped',
      message: 'Submodules point to other repositories and are not shown as exhibits.',
    });
  }

  return {
    schemaVersion: 1,
    name: repository.name,
    source: { kind: 'local', location: directory },
    branch: selection.branch,
    branches: selection.branches,
    commits,
    baseline,
    hasOlderCommits: olderParent !== undefined,
    limitations,
    provenance: [
      { data: 'Commits, order and merges', origin: 'git log --first-parent (local)' },
      { data: 'File changes and renames', origin: 'git diff against the first parent (local)' },
      { data: 'Branches', origin: 'git for-each-ref (local)' },
    ],
  };
}
