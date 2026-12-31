import { findMajorCommits, summarizeCommit, type Timeline } from '@git-time-museum/shared';
import { EYE_HEIGHT, type Pose } from '../camera/cameraRig.ts';
import { localPose } from '../camera/viewpoints.ts';
import { museumAt, type HallState } from '../layout/museumState.ts';
import { slotPosition, type MuseumPlan } from '../layout/plan.ts';
import { plural } from '../../timeline/format.ts';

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

/**
 * A slow movement towards what the commit changed. The camera stands on the free
 * floor opposite the changed exhibits, or walks in through the door when the
 * change is spread over the whole hall.
 */
export function cameraFor(stage: HallState, wasOpen: boolean): { from: Pose; to: Pose } {
  const { hall, openDepth } = stage;
  const changed = [
    ...stage.exhibits.filter((exhibit) => exhibit.status !== 'steady'),
    ...stage.departed,
  ].map((exhibit) => slotPosition(hall, exhibit.slot));
  const nearest = 1;
  const farthest = Math.max(nearest + 0.6, openDepth - 1.6);
  const within = (depth: number): number => Math.min(farthest, Math.max(nearest, depth));
  const right = changed.filter(({ side }) => side > 0);
  const left = changed.filter(({ side }) => side < 0);
  const main = right.length > left.length ? right : left;
  const isWide = changed.length === 0 || (changed.length > 4 && Math.min(left.length, right.length) > 1);
  if (isWide) {
    const start = hall.parentId !== null && wasOpen ? -1 : nearest;
    return {
      from: localPose(hall, start < 0 ? 0 : 0.8, start, EYE_HEIGHT, start < 0 ? 0 : 0.08, 0.02),
      to: localPose(hall, 0.2, within(hall.lobby * 0.72), 1.72, 0.01, 0),
    };
  }
  const wall = main[0]?.side ?? 0;
  const middle = main.reduce((sum, { depth }) => sum + depth, 0) / main.length;
  const spread = Math.max(...main.map(({ depth }) => Math.abs(depth - middle)));
  // Looks along the wall at an angle, so that neighbours give a sense of depth.
  const view = (depth: number, across: number, height: number, aim: number): Pose => {
    const side = -Math.sign(wall) * across;
    const from = within(depth);
    const yaw = -Math.atan2(wall - side, aim - from);
    return localPose(hall, side, from, height, yaw, -0.03);
  };
  const reach = 3.4 + spread;
  return {
    from: view(middle - reach - 1, Math.min(2.4, hall.width / 2 - 2.2), 1.58, middle + 0.4),
    to: view(middle - reach + 1.1, Math.min(1.5, hall.width / 2 - 2.2), 1.66, middle),
  };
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
  chooseTourCommits(timeline, options.stops).forEach((index) => {
    const stage = stageFor(plan, timeline, index);
    const wasOpen = museumAt(plan, timeline.snapshot(index - 1)).halls.has(stage.hall.id);
    const isMerge = (timeline.history.commits[index]?.parents.length ?? 0) > 1;
    shots.push({
      seconds: options.secondsPerShot,
      hallId: stage.hall.id,
      // A hall that this commit creates cannot be shown one commit earlier.
      startCommit: wasOpen ? index - 1 : index,
      commitIndex: index,
      camera: cameraFor(stage, wasOpen),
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
