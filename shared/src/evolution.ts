import { classifyFile, FILE_KINDS, type FileKind } from './fileKinds.ts';
import { folderChain, folderOf } from './paths.ts';
import type { Timeline } from './timeline.ts';

export interface EvolutionReport {
  readonly commits: number;
  readonly files: number;
  readonly folders: number;
  readonly kinds: readonly { kind: FileKind; files: number }[];
  readonly mostChanged: readonly { path: string; changes: number }[];
}

/** Metrics for the history between the first loaded commit and `commitIndex`. */
export function describeEvolution(
  timeline: Timeline,
  commitIndex: number,
  top = 5,
): EvolutionReport {
  const { files } = timeline.snapshot(commitIndex);
  const folders = new Set<string>();
  const kinds = new Map<FileKind, number>();
  for (const path of files.keys()) {
    for (const folder of folderChain(folderOf(path))) folders.add(folder);
    const { kind } = classifyFile(path);
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
  }
  folders.delete('');
  return {
    commits: commitIndex + 1,
    files: files.size,
    folders: folders.size,
    kinds: FILE_KINDS.map((kind) => ({ kind, files: kinds.get(kind) ?? 0 }))
      .filter((entry) => entry.files > 0)
      .sort((a, b) => b.files - a.files),
    mostChanged: [...files.values()]
      .filter((file) => file.changeCount > 0)
      .sort((a, b) => b.changeCount - a.changeCount || (a.path < b.path ? -1 : 1))
      .slice(0, top)
      .map((file) => ({ path: file.path, changes: file.changeCount })),
  };
}

/** Number of files after each commit, computed in one pass over the file lives. */
export function fileCountSeries(timeline: Timeline): number[] {
  const delta = new Array<number>(timeline.length + 1).fill(0);
  for (const life of timeline.lives) {
    for (const span of life.spans) {
      const from = Math.max(0, span.from);
      delta[from] = (delta[from] ?? 0) + 1;
      if (span.to < timeline.length) delta[span.to] = (delta[span.to] ?? 0) - 1;
    }
  }
  let total = 0;
  return delta.slice(0, timeline.length).map((change) => (total += change));
}
