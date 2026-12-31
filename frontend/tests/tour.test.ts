import type { RepositoryHistory } from '@git-time-museum/shared';
import { describe, expect, it, vi } from 'vitest';
import demoHistory from '../../demo/ocean-research-platform.json';
import { createModel, createScene } from '../src/data/museumModel.ts';
import { museumAt } from '../src/museum/layout/museumState.ts';
import { isWalkable, walkableAreas } from '../src/museum/layout/walkable.ts';
import { lightDuring, TourPlayer } from '../src/museum/tour/tourPlayer.ts';
import { createTour, FULL_TOUR, SHORT_TOUR } from '../src/museum/tour/tourScript.ts';

const model = createModel(demoHistory as RepositoryHistory);
const { plan, timeline } = model;

describe('tour script', () => {
  const shots = createTour(plan, timeline, FULL_TOUR);

  it('starts in the atrium, moves forward in history and ends with the building', () => {
    expect(shots[0]).toMatchObject({ hallId: '', commitIndex: 0 });
    expect(shots.at(-1)).toMatchObject({ camera: null, commitIndex: timeline.length - 1 });
    const commits = shots.map((shot) => shot.commitIndex);
    expect(commits).toEqual([...commits].sort((a, b) => a - b));
    expect(new Set(shots.map((shot) => shot.hallId)).size).toBeGreaterThan(3);
  });

  it('keeps the camera on free floor of an open hall', () => {
    for (const shot of shots) {
      if (!shot.camera) continue;
      const state = museumAt(plan, timeline.snapshot(shot.commitIndex));
      expect(state.halls.has(shot.hallId)).toBe(true);
      // The first moment of a shot must not show the ground beside a missing hall.
      expect(museumAt(plan, timeline.snapshot(shot.startCommit)).halls.has(shot.hallId)).toBe(true);
      const areas = walkableAreas(state);
      expect(isWalkable(areas, shot.camera.from), shot.hallId).toBe(true);
      expect(isWalkable(areas, shot.camera.to), shot.hallId).toBe(true);
    }
  });

  it('fits the export into about 15 seconds', () => {
    const seconds = createTour(plan, timeline, SHORT_TOUR).reduce((sum, s) => sum + s.seconds, 0);
    expect(seconds).toBe(15);
  });

  it('works for a history with a single commit', () => {
    const single = { ...(demoHistory as RepositoryHistory) };
    const one = createModel({ ...single, commits: single.commits.slice(0, 1) });
    expect(createTour(one.plan, one.timeline, FULL_TOUR)).toHaveLength(2);
  });
});

describe('tour player', () => {
  it('shows every commit of the script once and finishes', () => {
    const shots = createTour(plan, timeline, SHORT_TOUR);
    const setShot = vi.fn();
    const onCommit = vi.fn();
    const onFinish = vi.fn();
    const player = new TourPlayer(
      { setShot },
      shots,
      { onShot: vi.fn(), onCommit, onFinish },
      { still: false },
    );
    for (let i = 0; i < 16 * 20 && onFinish.mock.calls.length === 0; i += 1) player.advance(0.05);
    expect(onFinish).toHaveBeenCalledOnce();
    const shown = onCommit.mock.calls.map(([index]) => index as number);
    for (const shot of shots) expect(shown).toContain(shot.commitIndex);
    expect(shown.at(-1)).toBe(timeline.length - 1);
  });

  it('starts and ends every shot in the dark', () => {
    const shot = createTour(plan, timeline, SHORT_TOUR)[0];
    if (!shot) throw new Error('missing shot');
    expect(lightDuring(shot, 0)).toBe(0);
    expect(lightDuring(shot, shot.seconds / 2)).toBe(1);
    expect(lightDuring(shot, shot.seconds)).toBe(0);
  });
});

describe('private names', () => {
  it('removes repository, folder and file names from the scene', () => {
    const last = timeline.length - 1;
    const { state, texts } = createScene(model, last, true);
    const words = [
      texts.repository(),
      ...[...state.halls.keys()].map((id) => texts.hall(id)),
      ...[...state.exhibits.values()].map((e) => texts.exhibit(e.id, e.file.path)),
    ].join(' ');
    for (const secret of ['ocean', 'src', 'visualization', 'globe', 'README', 'stations']) {
      expect(words).not.toContain(secret);
    }
    expect(createScene(model, last, false).texts.repository()).toBe('ocean-research-platform');
  });

});
