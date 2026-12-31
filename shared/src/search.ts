import type { FileLife, PathSpan, Timeline } from './timeline.ts';

/** Where a file stands in relation to the selected commit. */
export type FilePresence = 'present' | 'removed' | 'future';

export interface FileStanding {
  readonly presence: FilePresence;
  /** The path at the selected commit, or the closest known one. */
  readonly span: PathSpan;
}

export type FileEventKind = 'added' | 'modified' | 'renamed' | 'deleted';

/** One recorded change of a file. */
export interface FileEvent {
  readonly index: number;
  readonly kind: FileEventKind;
  readonly path: string;
  /** The path before a move. */
  readonly previousPath?: string;
}

export interface FileMatch extends FileStanding {
  readonly life: FileLife;
  /** An earlier or later path, when only that one fits the query. */
  readonly otherPath: string | null;
}

export interface FileSearch {
  readonly matches: readonly FileMatch[];
  /** Number of matches before the limit was applied. */
  readonly total: number;
}

export function standingAt(life: FileLife, index: number): FileStanding {
  const current = life.spans.find((span) => span.from <= index && index < span.to);
  if (current) return { presence: 'present', span: current };
  const earlier = life.spans.findLast((span) => span.to <= index);
  if (earlier) return { presence: 'removed', span: earlier };
  return { presence: 'future', span: life.spans[0] as PathSpan };
}

/** The commit that shows a file best: the selected one, its last or its first. */
export function visitIndex(life: FileLife, index: number): number {
  const { presence, span } = standingAt(life, index);
  if (presence === 'present') return index;
  return Math.max(0, presence === 'removed' ? span.to - 1 : span.from);
}

/** What the loaded commits did to a file, oldest first. */
export function fileEvents(life: FileLife): FileEvent[] {
  return life.touches.map((index) => {
    const start = life.spans.findIndex((span) => span.from === index);
    const span = life.spans[start] ?? life.spans.findLast((other) => other.from <= index);
    const path = span?.path ?? '';
    const previous = start > 0 ? life.spans[start - 1] : undefined;
    if (previous) return { index, kind: 'renamed', path, previousPath: previous.path };
    if (index === life.bornAt) return { index, kind: 'added', path };
    return { index, kind: life.spans.at(-1)?.to === index ? 'deleted' : 'modified', path };
  });
}

const PRESENCE_ORDER: Readonly<Record<FilePresence, number>> = { present: 0, removed: 1, future: 2 };

/** 0 is best; null means that the path does not fit. */
function rank(path: string, query: string, words: readonly string[]): number | null {
  const text = path.toLowerCase();
  if (!words.every((word) => text.includes(word))) return null;
  const name = text.slice(text.lastIndexOf('/') + 1);
  if (name === query || text === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.includes(query)) return 2;
  return words.every((word) => name.includes(word)) ? 3 : 4;
}

/**
 * Finds files by name or path in the whole loaded history, including files that
 * were moved, removed or not created yet at the selected commit. `nameOf`
 * replaces the real paths while names are hidden.
 */
export function searchFiles(
  timeline: Timeline,
  query: string,
  index: number,
  { limit = 60, nameOf }: { limit?: number; nameOf?: (life: FileLife, path: string) => string } = {},
): FileSearch {
  const text = query.trim().toLowerCase().replaceAll('\\', '/').replace(/^\.?\//, '');
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return { matches: [], total: 0 };
  const label = nameOf ?? ((_life: FileLife, path: string) => path);
  const found: { match: FileMatch; score: number; key: string }[] = [];
  for (const life of timeline.lives) {
    const standing = standingAt(life, index);
    const name = label(life, standing.span.path);
    let score = rank(name, text, words);
    let otherPath: string | null = null;
    if (score === null && !nameOf) {
      const other = life.spans.find((span) => rank(span.path, text, words) !== null);
      if (!other) continue;
      otherPath = other.path;
      score = (rank(other.path, text, words) ?? 0) + 0.5;
    }
    if (score === null) continue;
    found.push({ match: { life, ...standing, otherPath }, score, key: name });
  }
  found.sort(
    (a, b) =>
      a.score - b.score ||
      PRESENCE_ORDER[a.match.presence] - PRESENCE_ORDER[b.match.presence] ||
      a.key.length - b.key.length ||
      (a.key < b.key ? -1 : 1),
  );
  return { matches: found.slice(0, limit).map(({ match }) => match), total: found.length };
}
