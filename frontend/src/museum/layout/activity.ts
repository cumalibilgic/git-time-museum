import type { Timeline } from '@git-time-museum/shared';
import type { Hall } from './plan.ts';

/** Commit index to bucket, spreading the loaded history evenly. */
export function bucketOf(index: number, commits: number, buckets: number): number {
  return Math.min(buckets - 1, Math.floor((index * buckets) / Math.max(1, commits)));
}

/** Recorded changes inside one hall, per stretch of history. */
export function hallActivity(hall: Hall, commits: number, buckets: number): number[] {
  const count = Math.min(buckets, Math.max(1, commits));
  const values = new Array<number>(count).fill(0);
  for (const { life, span } of hall.placements) {
    for (const touch of life.touches) {
      if (touch < span.from || touch >= span.to) continue;
      const bucket = bucketOf(touch, commits, count);
      values[bucket] = (values[bucket] ?? 0) + 1;
    }
  }
  return values;
}

/** Changed files of the whole repository, per stretch of history. */
export function repositoryActivity(timeline: Timeline, buckets: number): number[] {
  const count = Math.min(buckets, Math.max(1, timeline.length));
  const values = new Array<number>(count).fill(0);
  timeline.history.commits.forEach((commit, index) => {
    const bucket = bucketOf(index, timeline.length, count);
    values[bucket] = (values[bucket] ?? 0) + commit.changes.length;
  });
  return values;
}
