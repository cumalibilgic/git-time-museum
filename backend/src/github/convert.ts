import type { CommitRecord, FileChange } from '@git-time-museum/shared';

/** The parts of the GitHub REST responses that are used by the museum. */
export interface GitHubCommit {
  sha: string;
  parents: { sha: string }[];
  commit: {
    message: string;
    author: { name?: string; date?: string } | null;
    committer: { date?: string } | null;
  };
  files?: GitHubFile[];
}

export interface GitHubFile {
  filename: string;
  previous_filename?: string;
  status: string;
  additions?: number;
  deletions?: number;
  patch?: string;
}

export interface GitHubTree {
  truncated: boolean;
  tree: { path: string; type: string }[];
}

export interface CommitNode {
  readonly id: string;
  readonly parents: readonly string[];
  readonly source: GitHubCommit;
}

export function toNode(source: GitHubCommit): CommitNode {
  return { id: source.sha, parents: source.parents.map((parent) => parent.sha), source };
}

const SUBMODULE_PATCH = /^@@[^\n]*\n[+-]Subproject commit [0-9a-f]{40}/;

export function isSubmodule(file: GitHubFile): boolean {
  return file.patch !== undefined && SUBMODULE_PATCH.test(file.patch);
}

export function toChange(file: GitHubFile): FileChange | null {
  const path = file.filename;
  const lines =
    file.additions === undefined || file.deletions === undefined
      ? {}
      : { additions: file.additions, deletions: file.deletions };
  switch (file.status) {
    case 'added':
    case 'copied':
      return { kind: 'add', path, ...lines };
    case 'removed':
      return { kind: 'delete', path, ...lines };
    case 'modified':
    case 'changed':
      return { kind: 'modify', path, ...lines };
    case 'renamed':
      return file.previous_filename === undefined
        ? { kind: 'add', path, ...lines }
        : { kind: 'rename', path, previousPath: file.previous_filename, ...lines };
    default:
      return null;
  }
}

export function toCommit(
  source: GitHubCommit,
  changes: readonly FileChange[],
  detail: CommitRecord['detail'],
): CommitRecord {
  const { commit } = source;
  const authoredAt = commit.author?.date ?? commit.committer?.date ?? '';
  return {
    id: source.sha,
    parents: source.parents.map((parent) => parent.sha),
    subject: commit.message.split('\n', 1)[0] ?? '',
    authorName: commit.author?.name ?? 'Unknown',
    authoredAt,
    committedAt: commit.committer?.date ?? authoredAt,
    changes,
    detail,
  };
}

/** Additions and removals between two complete trees. */
export function diffTrees(before: readonly string[], after: readonly string[]): FileChange[] {
  const old = new Set(before);
  const current = new Set(after);
  return [
    ...before.filter((path) => !current.has(path)).map((path) => ({ kind: 'delete', path }) as const),
    ...after.filter((path) => !old.has(path)).map((path) => ({ kind: 'add', path }) as const),
  ];
}
