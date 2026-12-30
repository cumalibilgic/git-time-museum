/**
 * The common history model. Every data source (local Git, GitHub API, bundled
 * demo) is converted to this shape before it reaches the timeline or the museum.
 */

export type SourceKind = 'demo' | 'local' | 'github';

export type ChangeKind = 'add' | 'modify' | 'delete' | 'rename';

export interface FileChange {
  readonly kind: ChangeKind;
  readonly path: string;
  /** Only present for renames. */
  readonly previousPath?: string;
  /** Line counts are absent for binary files and when the source omits them. */
  readonly additions?: number;
  readonly deletions?: number;
}

/**
 * - `complete`: every changed file of this commit is listed.
 * - `partial`: additions and removals are known, some modifications may be missing.
 * - `unknown`: the source could not provide the change list.
 */
export type ChangeDetail = 'complete' | 'partial' | 'unknown';

export interface CommitRecord {
  readonly id: string;
  /** Parent ids in Git order; the first entry is the mainline parent. */
  readonly parents: readonly string[];
  readonly subject: string;
  readonly authorName: string;
  /** ISO-8601 dates. Informational only: they never define the order. */
  readonly authoredAt: string;
  readonly committedAt: string;
  readonly changes: readonly FileChange[];
  readonly detail: ChangeDetail;
}

export interface Baseline {
  /** Commit whose tree is described, i.e. the parent of the first loaded commit. */
  readonly commitId: string;
  readonly files: readonly string[];
}

export type LimitationCode =
  | 'history-window'
  | 'shallow-clone'
  | 'tree-truncated'
  | 'commit-detail-partial'
  | 'commit-detail-unknown'
  | 'branches-truncated'
  | 'submodules-skipped';

export interface Limitation {
  readonly code: LimitationCode;
  readonly message: string;
}

export interface ProvenanceEntry {
  readonly data: string;
  readonly origin: string;
}

export interface RepositoryHistory {
  readonly schemaVersion: 1;
  readonly name: string;
  readonly source: {
    readonly kind: SourceKind;
    /** Human readable location: a path, a URL or a demo label. */
    readonly location: string;
  };
  readonly branch: string;
  readonly branches: readonly string[];
  /** Mainline (first-parent) commits of `branch`, oldest first. */
  readonly commits: readonly CommitRecord[];
  /** Files that already existed before the first loaded commit. */
  readonly baseline: Baseline | null;
  /** True when older mainline commits exist beyond the loaded window. */
  readonly hasOlderCommits: boolean;
  readonly limitations: readonly Limitation[];
  readonly provenance: readonly ProvenanceEntry[];
}

export interface ApiErrorBody {
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly hint?: string;
  };
}

export interface ServerStatus {
  readonly name: 'git-time-museum';
  readonly allowedRoots: readonly string[];
  readonly startupRepository: string | null;
  readonly githubTokenConfigured: boolean;
}

export interface LocalRepositoryEntry {
  readonly name: string;
  readonly path: string;
}
