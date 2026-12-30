import { findMajorCommits, summarizeCommit, type Timeline } from '@git-time-museum/shared';
import { EYE_HEIGHT, type Pose } from '../camera/cameraRig.ts';
import { localPose } from '../camera/viewpoints.ts';
import { museumAt, type HallState } from '../layout/museumState.ts';
import type { MuseumPlan } from '../layout/plan.ts';

export interface TourCard {
  readonly eyebrow: string;
  readonly commitIndex: number;
  /** Facts from the diff, for example "8 files added". */
  readonly facts: readonly string[];
}

export interface TourShot {
  readonly seconds: number;
  readonly hallId: string;
  /** Commit shown when the shot starts and the one revealed during it. */
  readonly startCommit: number;
  readonly commitIndex: number;
  /** Two poses to move between, or null for the view of the whole building. */
  readonly camera: { readonly from: Pose; readonly to: Pose } | null;
  readonly card: TourCard;
}

export interface TourOptions {
  readonly stops: number;
  readonly secondsPerShot: number;
  readonly finalSeconds: number;
}

export const FULL_TOUR: TourOptions = { stops: 6, secondsPerShot: 7, finalSeconds: 9 };
/** Five shots of three seconds. */
export const SHORT_TOUR: TourOptions = { stops: 3, secondsPerShot: 3, finalSeconds: 3 };

const plural = (count: number, one: string, many = `${one}s`): string =>
  `${count.toLocaleString('en')} ${count === 1 ? one : many}`;

export function describeFacts(timeline: Timeline, index: number): string[] {
  const summary = summarizeCommit(timeline, index);
  const facts: string[] = [];
  if (summary.added > 0) facts.push(`${plural(summary.added, 'file')} added`);
  if (summary.modified > 0) facts.push(`${plural(summary.modified, 'file')} modified`);
  if (summary.renamed > 0) facts.push(`${plural(summary.renamed, 'file')} moved`);
  if (summary.deleted > 0) facts.push(`${plural(summary.deleted, 'file')} removed`);
  if (summary.newFolders > 0) {
    facts.push(plural(summary.newFolders, 'new directory', 'new directories'));
  }
  return facts;
}

/** Large commits first, then the commits with the most changes, in history order. */
export function chooseTourCommits(timeline: Timeline, stops: number): number[] {
  const last = timeline.length - 1;
  const inner = (index: number): boolean => index > 0 && index < last;
  const bySize = timeline.history.commits
    .map((commit, index) => ({ index, size: commit.changes.length }))
    .filter(({ index, size }) => inner(index) && size > 0)
    .sort((a, b) => b.size - a.size || a.index - b.index)
    .map(({ index }) => index);
  const major = findMajorCommits(timeline.history).filter(inner);
  major.sort((a, b) => bySize.indexOf(a) - bySize.indexOf(b));
  return [...new Set([...major, ...bySize])].slice(0, stops).sort((a, b) => a - b);
}

/** The hall in which most of the commit is visible. */
function stageFor(plan: MuseumPlan, timeline: Timeline, index: number): HallState {
  const state = museumAt(plan, timeline.snapshot(index));
  let best = state.halls.get(plan.atriumId) as HallState;
  let bestCount = 0;
  for (const hall of state.halls.values()) {
    const count =
      hall.exhibits.filter((exhibit) => exhibit.status !== 'steady').length * 2 +
      hall.departed.length;
    if (count > bestCount) {
      best = hall;
      bestCount = count;
    }
  }
  return best;
}

/** Slow movements that stay on the free floor of the hall. */
function cameraFor(stage: HallState, variant: number): { from: Pose; to: Pose } {
  const { hall, openDepth } = stage;
  const first = hall.lobby + 0.2;
  const end = Math.max(first + 0.6, openDepth - 3.2);
  const pose = (side: number, depth: number, height: number, yaw: number, pitch: number) =>
    localPose(hall, side, depth, height, yaw, pitch);
  switch (variant % 4) {
    case 0:
      return {
        from: pose(0.9, 1.4, EYE_HEIGHT, 0.1, 0),
        to: pose(0.2, Math.max(2.4, first - 1), EYE_HEIGHT, 0.02, 0),
      };
    case 1:
      return {
        from: pose(2.6, first, 1.5, 0.78, 0.01),
        to: pose(2.2, Math.min(end, first + 3.4), 1.6, 0.98, 0.01),
      };
    case 2:
      return {
        from: pose(-1.6, 1, 2.3, -0.52, -0.05),
        to: pose(-0.8, Math.max(2, first - 1.6), 1.8, -0.64, -0.02),
      };
    default:
      return {
        from: pose(-2.6, first, 1.5, -0.8, 0.01),
        to: pose(-2.2, Math.min(end, first + 3.4), 1.6, -1, 0.01),
      };
  }
}

/** Builds the tour from recorded commits only; nothing is invented for effect. */
export function createTour(plan: MuseumPlan, timeline: Timeline, options: TourOptions): TourShot[] {
  if (timeline.length === 0) return [];
  const last = timeline.length - 1;
  const opening = museumAt(plan, timeline.snapshot(0)).halls.get(plan.atriumId) as HallState;
  const shots: TourShot[] = [
    {
      seconds: options.secondsPerShot,
      hallId: plan.atriumId,
      startCommit: 0,
      commitIndex: 0,
      camera: {
        from: localPose(opening.hall, 1.5, 1, 1.7, 0.08, 0.1),
        to: localPose(opening.hall, 0.3, 5.4, 1.7, 0.02, 0.04),
      },
      card: {
        eyebrow: timeline.history.hasOlderCommits ? 'Earliest loaded commit' : 'First commit',
        commitIndex: 0,
        facts: describeFacts(timeline, 0),
      },
    },
  ];
  chooseTourCommits(timeline, options.stops).forEach((index, position) => {
    const stage = stageFor(plan, timeline, index);
    const isMerge = (timeline.history.commits[index]?.parents.length ?? 0) > 1;
    shots.push({
      seconds: options.secondsPerShot,
      hallId: stage.hall.id,
      startCommit: index - 1,
      commitIndex: index,
      camera: cameraFor(stage, position),
      card: {
        eyebrow: `${isMerge ? 'Merge' : 'Commit'} ${index + 1} of ${timeline.length}`,
        commitIndex: index,
        facts: describeFacts(timeline, index),
      },
    });
  });
  const files = timeline.snapshot(last).files.size;
  shots.push({
    seconds: options.finalSeconds,
    hallId: plan.atriumId,
    startCommit: last,
    commitIndex: last,
    camera: null,
    card: {
      eyebrow: 'The museum today',
      commitIndex: last,
      facts: [
        plural(timeline.length, 'commit'),
        plural(files, 'file'),
        plural(museumAt(plan, timeline.snapshot(last)).halls.size, 'hall'),
      ],
    },
  });
  return shots;
}
