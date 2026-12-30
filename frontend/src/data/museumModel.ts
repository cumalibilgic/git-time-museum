import { extensionOf, findMajorCommits, Timeline, type RepositoryHistory } from '@git-time-museum/shared';
import { bucketOf, hallActivity, repositoryActivity } from '../museum/layout/activity.ts';
import { museumAt, type MuseumState } from '../museum/layout/museumState.ts';
import { createPlan, type MuseumPlan } from '../museum/layout/plan.ts';
import type { MuseumScene, MuseumTexts } from '../museum/scene/museumScene.ts';

const RING_FINS = 72;
const RELIEF_BARS = 36;

/** Everything derived once from a loaded history. */
export interface MuseumModel {
  readonly history: RepositoryHistory;
  readonly timeline: Timeline;
  readonly plan: MuseumPlan;
  readonly majorCommits: ReadonlySet<number>;
  readonly repositoryActivity: readonly number[];
  readonly hallActivity: ReadonlyMap<string, readonly number[]>;
}

export function createModel(history: RepositoryHistory): MuseumModel {
  const timeline = new Timeline(history);
  const plan = createPlan(timeline);
  const buckets = Math.min(RELIEF_BARS, Math.max(1, timeline.length));
  return {
    history,
    timeline,
    plan,
    majorCommits: new Set(findMajorCommits(history)),
    repositoryActivity: repositoryActivity(timeline, RING_FINS),
    hallActivity: new Map(
      [...plan.halls.values()].map((hall) => [
        hall.id,
        hallActivity(hall, timeline.length, buckets),
      ]),
    ),
  };
}

/** Real names, or neutral ones when the visitor wants to share pictures. */
export function createTexts(
  model: MuseumModel,
  state: MuseumState,
  privateNames: boolean,
): MuseumTexts {
  const hallNumbers = new Map([...model.plan.halls.keys()].map((id, index) => [id, index]));
  const count = (id: string): string => {
    const hall = state.halls.get(id);
    const files = (hall?.exhibits.length ?? 0) + (hall?.archived.length ?? 0);
    if (files === 0) return 'Passage to further halls';
    return files === 1 ? '1 exhibit' : `${files.toLocaleString('en')} exhibits`;
  };
  const repository = privateNames ? 'Private repository' : model.history.name;
  return {
    repository: () => repository,
    hall: (id) => {
      if (id === model.plan.atriumId) return repository;
      if (privateNames) return `Gallery ${hallNumbers.get(id) ?? 0}`;
      return model.plan.halls.get(id)?.title ?? id;
    },
    hallDetail: count,
    exhibit: (id, path) => {
      if (!privateNames) return path.slice(path.lastIndexOf('/') + 1);
      const extension = extensionOf(path);
      return `Exhibit ${Number(id.slice(1)) + 1}${extension ? ` .${extension}` : ''}`;
    },
  };
}

export function createScene(
  model: MuseumModel,
  commitIndex: number,
  privateNames: boolean,
): MuseumScene {
  const { timeline, plan } = model;
  const state = museumAt(plan, timeline.snapshot(commitIndex));
  return {
    plan,
    state,
    texts: createTexts(model, state, privateNames),
    activity: {
      repository: model.repositoryActivity,
      halls: model.hallActivity,
      // The relief and the ring use different resolutions of the same position.
      reached: {
        repository: bucketOf(commitIndex, timeline.length, model.repositoryActivity.length),
        halls: bucketOf(commitIndex, timeline.length, Math.min(RELIEF_BARS, timeline.length)),
      },
    },
  };
}
