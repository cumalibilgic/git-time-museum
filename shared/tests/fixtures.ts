import type { CommitRecord, FileChange, RepositoryHistory } from '../src/index.ts';

export function commit(
  id: string,
  changes: readonly FileChange[],
  overrides: Partial<CommitRecord> = {},
): CommitRecord {
  return {
    id,
    parents: [],
    subject: `Commit ${id}`,
    authorName: 'Test Author',
    authoredAt: '2024-01-01T00:00:00Z',
    committedAt: '2024-01-01T00:00:00Z',
    changes,
    detail: 'complete',
    ...overrides,
  };
}

export const add = (path: string): FileChange => ({ kind: 'add', path });
export const modify = (path: string): FileChange => ({ kind: 'modify', path });
export const remove = (path: string): FileChange => ({ kind: 'delete', path });
export const rename = (previousPath: string, path: string): FileChange => ({
  kind: 'rename',
  path,
  previousPath,
});

export function history(
  commits: readonly CommitRecord[],
  overrides: Partial<RepositoryHistory> = {},
): RepositoryHistory {
  return {
    schemaVersion: 1,
    name: 'fixture',
    source: { kind: 'local', location: '/fixture' },
    branch: 'main',
    branches: ['main'],
    commits,
    baseline: null,
    hasOlderCommits: false,
    limitations: [],
    provenance: [],
    ...overrides,
  };
}
