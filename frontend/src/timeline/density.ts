import { bucketOf } from '../museum/layout/activity.ts';
import type { RepositoryHistory } from '@git-time-museum/shared';

export interface DensityBar {
  /** First and last commit index covered by the bar. */
  readonly from: number;
  readonly to: number;
  /** Largest number of changed files in one commit of the bar. */
  readonly peak: number;
  readonly hasMerge: boolean;
  readonly hasMajor: boolean;
}

/** Groups commits so that even long histories fit the width of the timeline. */
export function densityBars(
  history: RepositoryHistory,
  major: ReadonlySet<number>,
  maxBars: number,
): DensityBar[] {
  const total = history.commits.length;
  const count = Math.max(1, Math.min(maxBars, total));
  const bars: { -readonly [Key in keyof DensityBar]: DensityBar[Key] }[] = [];
  history.commits.forEach((commit, index) => {
    const bucket = bucketOf(index, total, count);
    const bar = (bars[bucket] ??= { from: index, to: index, peak: 0, hasMerge: false, hasMajor: false });
    bar.to = index;
    bar.peak = Math.max(bar.peak, commit.changes.length);
    bar.hasMerge ||= commit.parents.length > 1;
    bar.hasMajor ||= major.has(index);
  });
  return bars;
}
