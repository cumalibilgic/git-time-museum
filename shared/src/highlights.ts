import type { ChangeKind, CommitRecord, RepositoryHistory } from './model.ts';
import { folderChain, folderOf } from './paths.ts';
import type { Timeline } from './timeline.ts';

export interface CommitSummary {
  readonly filesChanged: number;
  readonly added: number;
  readonly modified: number;
  readonly deleted: number;
  readonly renamed: number;
  readonly newFolders: number;
  readonly removedFolders: number;
  readonly isMerge: boolean;
}

function foldersOf(files: Iterable<string>): Set<string> {
  const folders = new Set<string>();
  for (const file of files) for (const folder of folderChain(folderOf(file))) folders.add(folder);
  folders.delete('');
  return folders;
}

/** Counts taken from the real diff of one commit against its first parent. */
export function summarizeCommit(timeline: Timeline, index: number): CommitSummary {
  const commit = timeline.history.commits[index];
  const changes = commit?.changes ?? [];
  const count = (kind: string) => changes.filter((change) => change.kind === kind).length;
  const before = foldersOf(timeline.snapshot(index - 1).files.keys());
  const after = foldersOf(timeline.snapshot(index).files.keys());
  return {
    filesChanged: changes.length,
    added: count('add'),
    modified: count('modify'),
    deleted: count('delete'),
    renamed: count('rename'),
    newFolders: [...after].filter((folder) => !before.has(folder)).length,
    removedFolders: [...before].filter((folder) => !after.has(folder)).length,
    isMerge: (commit?.parents.length ?? 0) > 1,
  };
}

/**
 * Marks commits that are unusually large for this repository: at least five
 * files and at least twice the mean change size, capped to 5% of the history
 * (minimum five commits). Ties are resolved in favour of the older commit.
 */
export function findMajorCommits(history: RepositoryHistory): number[] {
  const sizes = history.commits.map((commit) => commit.changes.length);
  if (sizes.length === 0) return [];
  const mean = sizes.reduce((sum, size) => sum + size, 0) / sizes.length;
  const threshold = Math.max(5, mean * 2);
  const cap = Math.max(5, Math.floor(sizes.length * 0.05));
  return sizes
    .map((size, index) => ({ size, index }))
    .filter((entry) => entry.size >= threshold)
    .sort((a, b) => b.size - a.size || a.index - b.index)
    .slice(0, cap)
    .map((entry) => entry.index)
    .sort((a, b) => a - b);
}

/** What most of the changed files of a commit have in common. */
export type CommitNature = 'added' | 'modified' | 'renamed' | 'deleted' | 'mixed';

const NATURES: Readonly<Record<ChangeKind, CommitNature>> = {
  add: 'added',
  modify: 'modified',
  rename: 'renamed',
  delete: 'deleted',
};

/**
 * The kind of change that makes up more than half of a commit. Incomplete change
 * lists do not allow such a statement.
 */
export function natureOf(commit: CommitRecord): CommitNature {
  if (commit.detail !== 'complete') return 'mixed';
  const counts = new Map<ChangeKind, number>();
  for (const { kind } of commit.changes) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  for (const [kind, count] of counts) if (count * 2 > commit.changes.length) return NATURES[kind];
  return 'mixed';
}
