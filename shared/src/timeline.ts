import type { FileChange, RepositoryHistory } from './model.ts';

/** A stretch of history during which a file kept the same path. */
export interface PathSpan {
  readonly path: string;
  /** First commit index at which the path exists; -1 when it predates the window. */
  readonly from: number;
  /** First commit index at which the path no longer exists; Infinity when alive. */
  readonly to: number;
}

/** One file followed through renames, from its creation to its removal. */
export interface FileLife {
  readonly id: string;
  /** Commit index of the addition, or null when it is not part of the loaded history. */
  readonly bornAt: number | null;
  readonly spans: readonly PathSpan[];
  /** Ascending commit indexes that touched the file, including its creation. */
  readonly touches: readonly number[];
}

export interface FileState {
  readonly life: FileLife;
  readonly path: string;
  readonly firstSeen: number | null;
  /** Null when no loaded commit touched the file. */
  readonly lastChanged: number | null;
  /** Known changes up to the snapshot, including the addition. */
  readonly changeCount: number;
}

export interface Snapshot {
  readonly commitIndex: number;
  readonly files: ReadonlyMap<string, FileState>;
}

interface MutableLife {
  id: string;
  bornAt: number | null;
  spans: { path: string; from: number; to: number }[];
  touches: number[];
}

function upperBound(values: readonly number[], target: number): number {
  let low = 0;
  let high = values.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((values[middle] ?? 0) <= target) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * Follows every file of a history once and then answers snapshot queries for any
 * commit without replaying the changes.
 */
export class Timeline {
  readonly history: RepositoryHistory;
  readonly lives: readonly FileLife[];

  constructor(history: RepositoryHistory) {
    this.history = history;
    this.lives = followFiles(history);
  }

  get length(): number {
    return this.history.commits.length;
  }

  /** A file by the id of its life, however often it was moved. */
  life(id: string): FileLife | undefined {
    const life = this.lives[Number(id.slice(1))];
    return life?.id === id ? life : undefined;
  }

  clamp(index: number): number {
    return Math.max(0, Math.min(this.length - 1, Math.round(index)));
  }

  indexOf(commitId: string): number {
    return this.history.commits.findIndex((commit) => commit.id === commitId);
  }

  /** The file tree right after `commitIndex` was applied. */
  snapshot(commitIndex: number): Snapshot {
    const files = new Map<string, FileState>();
    for (const life of this.lives) {
      const span = life.spans.find((s) => s.from <= commitIndex && commitIndex < s.to);
      if (!span) continue;
      const changeCount = upperBound(life.touches, commitIndex);
      files.set(span.path, {
        life,
        path: span.path,
        firstSeen: life.bornAt,
        lastChanged: life.touches[changeCount - 1] ?? null,
        changeCount,
      });
    }
    return { commitIndex, files };
  }

  /** Files that existed at some earlier point and are gone at `commitIndex`. */
  removedBefore(commitIndex: number): { path: string; removedAt: number }[] {
    const removed: { path: string; removedAt: number }[] = [];
    for (const life of this.lives) {
      const last = life.spans.at(-1);
      if (last && last.to <= commitIndex) removed.push({ path: last.path, removedAt: last.to });
    }
    return removed.sort((a, b) => b.removedAt - a.removedAt);
  }
}

function followFiles(history: RepositoryHistory): FileLife[] {
  const lives: MutableLife[] = [];
  const alive = new Map<string, MutableLife>();

  const start = (path: string, from: number, bornAt: number | null): MutableLife => {
    const life: MutableLife = {
      id: `f${lives.length}`,
      bornAt,
      spans: [{ path, from, to: Number.POSITIVE_INFINITY }],
      touches: [],
    };
    lives.push(life);
    alive.set(path, life);
    return life;
  };

  const close = (life: MutableLife, index: number): void => {
    const span = life.spans.at(-1);
    if (span) span.to = index;
  };

  for (const path of history.baseline?.files ?? []) start(path, -1, null);

  const apply = (changes: readonly FileChange[], index: number): void => {
    // Leave old paths first: a commit may swap two names or reuse a deleted one.
    const moving = new Map<FileChange, MutableLife>();
    for (const change of changes) {
      const oldPath = change.kind === 'rename' ? change.previousPath : change.path;
      if (change.kind !== 'delete' && change.kind !== 'rename') continue;
      const life = oldPath === undefined ? undefined : alive.get(oldPath);
      if (!life || oldPath === undefined) continue;
      close(life, index);
      alive.delete(oldPath);
      if (change.kind === 'rename') moving.set(change, life);
      else life.touches.push(index);
    }
    for (const change of changes) {
      if (change.kind === 'delete') continue;
      const moved = moving.get(change);
      if (moved) {
        moved.spans.push({ path: change.path, from: index, to: Number.POSITIVE_INFINITY });
        moved.touches.push(index);
        alive.set(change.path, moved);
        continue;
      }
      const existing = alive.get(change.path);
      const life = existing ?? start(change.path, index, change.kind === 'add' ? index : null);
      life.touches.push(index);
    }
  };

  history.commits.forEach((commit, index) => {
    apply(commit.changes, index);
  });
  return lives;
}
