import {
  comparePaths,
  folderOf,
  type FileLife,
  type PathSpan,
  type Timeline,
} from '@git-time-museum/shared';
import type { FolderSelection } from './folders.ts';

/** One file standing at one place during one stretch of history. */
export interface Placement {
  readonly life: FileLife;
  readonly span: PathSpan;
  /** Null when the hall is full and the file is kept in the archive cabinet. */
  readonly slot: number | null;
}

/**
 * Gives every file a fixed slot for as long as it stays in a folder. A slot is
 * reused only after its file has left, so exhibits never shuffle around when
 * the timeline moves.
 */
export function placeFiles(
  timeline: Timeline,
  selection: FolderSelection,
  maxSlots: number,
): Map<string, Placement[]> {
  const byHall = new Map<string, { life: FileLife; span: PathSpan }[]>();
  for (const life of timeline.lives) {
    for (const span of life.spans) {
      const hall = selection.hallFor(folderOf(span.path));
      const list = byHall.get(hall);
      if (list) list.push({ life, span });
      else byHall.set(hall, [{ life, span }]);
    }
  }

  const result = new Map<string, Placement[]>();
  for (const [hall, stays] of byHall) {
    stays.sort((a, b) => a.span.from - b.span.from || comparePaths(a.span.path, b.span.path));
    const occupiedUntil: number[] = [];
    result.set(
      hall,
      stays.map(({ life, span }) => {
        let slot = occupiedUntil.findIndex((until) => until <= span.from);
        if (slot === -1) slot = occupiedUntil.length;
        if (slot >= maxSlots) return { life, span, slot: null };
        occupiedUntil[slot] = span.to;
        return { life, span, slot };
      }),
    );
  }
  return result;
}
