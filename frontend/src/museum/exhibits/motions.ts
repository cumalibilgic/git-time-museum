import type { HallState } from '../layout/museumState.ts';

/**
 * What the selected commit did, as a movement. New files rise from the floor and
 * removed ones sink into it; moved files leave and arrive through the air.
 */
export type Motion = 'rise' | 'settle' | 'sink' | 'lift';

export interface FieldMotions {
  readonly arriving: ReadonlyMap<string, 'rise' | 'settle'>;
  /** Exhibits that stood here before the commit and are gone now. */
  readonly leaving: ReadonlyMap<string, 'sink' | 'lift'>;
}

export const NO_MOTION: FieldMotions = { arriving: new Map(), leaving: new Map() };

/** Compares two states of a hall. Only recorded changes lead to a movement. */
export function motionsBetween(
  known: ReadonlyMap<string, number>,
  state: HallState,
  isForward: boolean,
): FieldMotions {
  return {
    arriving: new Map(
      state.exhibits
        .filter((exhibit) => known.get(exhibit.id) !== exhibit.slot)
        .map((exhibit) => [exhibit.id, exhibit.status === 'renamed' ? 'settle' : 'rise']),
    ),
    // Going back in time must not look as if a file was removed again.
    leaving: new Map(
      isForward
        ? state.departed
            .filter((departed) => known.has(departed.id))
            .map((departed) => [departed.id, departed.hasMoved ? 'lift' : 'sink'])
        : [],
    ),
  };
}
