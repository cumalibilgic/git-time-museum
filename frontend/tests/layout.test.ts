import { Timeline, type FileChange, type RepositoryHistory } from '@git-time-museum/shared';
import { describe, expect, it } from 'vitest';
import demoHistory from '../../demo/ocean-research-platform.json';
import { selectFolders } from '../src/museum/layout/folders.ts';
import { contains, overlaps, type Point } from '../src/museum/layout/geometry.ts';
import { museumAt } from '../src/museum/layout/museumState.ts';
import { createPlan, type MuseumPlan } from '../src/museum/layout/plan.ts';
import { findRoute, locate, smoothRoute } from '../src/museum/layout/route.ts';
import { isWalkable, moveWithin, walkableAreas } from '../src/museum/layout/walkable.ts';

const demo = new Timeline(demoHistory as RepositoryHistory);

function timelineOf(...commits: FileChange[][]): Timeline {
  return new Timeline({
    schemaVersion: 1,
    name: 'fixture',
    source: { kind: 'local', location: '/fixture' },
    branch: 'main',
    branches: ['main'],
    commits: commits.map((changes, index) => ({
      id: String(index),
      parents: index > 0 ? [String(index - 1)] : [],
      subject: `Commit ${index}`,
      authorName: 'Test',
      authoredAt: '2024-01-01T00:00:00Z',
      committedAt: '2024-01-01T00:00:00Z',
      changes,
      detail: 'complete',
    })),
    baseline: null,
    hasOlderCommits: false,
    limitations: [],
    provenance: [],
  });
}

const adds = (...paths: string[]): FileChange[] => paths.map((path) => ({ kind: 'add', path }));

/** Wide and deep: 7 top folders with nested folders and different sizes. */
const large = timelineOf(
  Array.from({ length: 900 }, (_, i) => ({
    kind: 'add' as const,
    path: `d${i % 7}/${i % 3 ? `e${i % 11}/` : ''}${i % 5 ? '' : `f${i % 4}/g/`}file${i}.ts`,
  })),
);

function expectNoOverlap(plan: MuseumPlan): void {
  const rects = [...plan.halls.values()].flatMap((hall) => [
    hall.rect,
    ...(hall.corridorRect ? [hall.corridorRect] : []),
  ]);
  rects.forEach((a, i) => {
    rects.slice(i + 1).forEach((b) => {
      expect(overlaps(a, b)).toBe(false);
    });
  });
}

describe('folder selection', () => {
  it('joins folder chains without own files', () => {
    const { halls } = selectFolders(['src/main/java/App.java', 'src/main/java/util/A.java'], 99);
    expect([...halls.keys()]).toEqual(['', 'src/main/java', 'src/main/java/util']);
    expect(halls.get('src/main/java')?.title).toBe('src/main/java');
    expect(halls.get('src/main/java/util')?.title).toBe('util');
  });

  it('merges the deepest folders when the limit is reached', () => {
    const selection = selectFolders(['a/x/1', 'a/2', 'b/3', 'c/4'], 3);
    expect([...selection.halls.keys()]).toEqual(['', 'a', 'b']);
    expect(selection.mergedFolders).toBe(2);
    expect(selection.hallFor('a/x')).toBe('a');
    expect(selection.hallFor('c')).toBe('');
  });
});

describe('floor plan', () => {
  it('is identical for the same history', () => {
    const plain = (plan: MuseumPlan) => JSON.stringify([...plan.halls]);
    expect(plain(createPlan(demo))).toBe(plain(createPlan(new Timeline(demo.history))));
  });

  it('never lets halls or corridors overlap', () => {
    expectNoOverlap(createPlan(demo));
    expectNoOverlap(createPlan(large));
  });

  it('connects every hall to its parent', () => {
    const plan = createPlan(large);
    for (const hall of plan.halls.values()) {
      for (const childId of hall.childIds) expect(plan.halls.get(childId)?.parentId).toBe(hall.id);
    }
    expect(plan.halls.get('')?.parentId).toBeNull();
  });

  it('archives files beyond the capacity instead of dropping them', () => {
    const timeline = timelineOf(adds(...Array.from({ length: 60 }, (_, i) => `many/f${i}`)));
    const plan = createPlan(timeline);
    const hall = museumAt(plan, timeline.snapshot(0)).halls.get('many');
    expect(hall?.exhibits).toHaveLength(40);
    expect(hall?.archived).toHaveLength(20);
  });
});

describe('museum through time', () => {
  it('shows exactly the files of every demo snapshot', () => {
    const plan = createPlan(demo);
    for (let index = 0; index < demo.length; index += 1) {
      const snapshot = demo.snapshot(index);
      const shown = [...museumAt(plan, snapshot).exhibits.values()].map((e) => e.file.path);
      expect(shown.sort()).toEqual([...snapshot.files.keys()].sort());
    }
  });

  it('keeps slots stable, reuses free ones and grows bay by bay', () => {
    const timeline = timelineOf(
      adds('a/1', 'a/2'),
      [{ kind: 'delete', path: 'a/1' }],
      adds('a/3', 'a/4', 'a/5', 'a/6', 'a/7'),
    );
    const plan = createPlan(timeline);
    const at = (index: number) => museumAt(plan, timeline.snapshot(index)).halls.get('a');
    const slots = (index: number) =>
      Object.fromEntries(at(index)?.exhibits.map((e) => [e.file.path, e.slot]) ?? []);
    expect(slots(0)).toEqual({ 'a/1': 0, 'a/2': 1 });
    expect(slots(1)).toEqual({ 'a/2': 1 });
    expect(slots(2)).toMatchObject({ 'a/2': 1, 'a/3': 0, 'a/4': 2 });
    expect(at(1)?.departed.map((exhibit) => exhibit.path)).toEqual(['a/1']);
    expect(at(1)?.departed[0]?.hasMoved).toBe(false);
    expect(at(2)?.departed).toEqual([]);
    expect(at(2)?.openDepth).toBeGreaterThan(at(0)?.openDepth ?? 0);
  });

  it('does not present a moved file as removed', () => {
    const timeline = timelineOf(adds('a/x', 'a/keep'), [
      { kind: 'rename', previousPath: 'a/x', path: 'b/x' },
    ]);
    const { halls } = museumAt(createPlan(timeline), timeline.snapshot(1));
    expect(halls.get('a')?.departed).toMatchObject([{ path: 'a/x', hasMoved: true }]);
    expect(halls.get('b')?.exhibits[0]?.status).toBe('renamed');
  });

  it('opens and closes halls with their folders', () => {
    const timeline = timelineOf(adds('README.md'), adds('a/b/x'), [
      { kind: 'rename', previousPath: 'a/b/x', path: 'c/x' },
    ]);
    const plan = createPlan(timeline);
    const open = (index: number) => [...museumAt(plan, timeline.snapshot(index)).halls.keys()];
    expect(open(0)).toEqual(['']);
    expect(open(1).sort()).toEqual(['', 'a/b']);
    expect(open(2).sort()).toEqual(['', 'c']);
    expect(museumAt(plan, timeline.snapshot(2)).halls.get('c')?.exhibits[0]?.status).toBe('renamed');
  });
});

describe('walking', () => {
  const last = (timeline: Timeline) => timeline.snapshot(timeline.length - 1);

  it('routes between all halls without touching a wall', () => {
    for (const timeline of [demo, large]) {
      const plan = createPlan(timeline);
      const areas = walkableAreas(museumAt(plan, last(timeline)));
      const ids = [...plan.halls.keys()];
      for (const from of ids) {
        const start = findRoute(plan, { x: 0, z: -3 }, from).at(-1) as Point;
        const to = ids[(ids.indexOf(from) * 5 + 3) % ids.length] as string;
        const route = smoothRoute(findRoute(plan, start, to));
        for (const point of route) expect(isWalkable(areas, point), `${from} > ${to}`).toBe(true);
        expect(locate(plan, route.at(-1) as Point)).toEqual({ hallId: to, inCorridor: false });
      }
    }
  });

  it('does not let visitors pass through walls, even with large steps', () => {
    const plan = createPlan(demo);
    const state = museumAt(plan, last(demo));
    const areas = walkableAreas(state);
    const atrium = plan.halls.get('');
    let position: Point = { x: 0, z: -3 };
    position = moveWithin(areas, position, { x: 100, z: 0 });
    expect(contains(atrium?.rect ?? { x0: 0, x1: 0, z0: 0, z1: 0 }, position)).toBe(true);
    const slid = moveWithin(areas, position, { x: 5, z: -2 });
    expect(slid.x).toBeCloseTo(position.x);
    expect(slid.z).toBeLessThan(position.z);
  });

  it('brings visitors back when their hall disappears', () => {
    const plan = createPlan(demo);
    const hall = plan.halls.get('docs/api');
    const early = walkableAreas(museumAt(plan, demo.snapshot(0)));
    const lost = { x: hall?.rect.x0 ?? 0, z: hall?.rect.z0 ?? 0 };
    expect(isWalkable(early, moveWithin(early, lost, { x: 0, z: 0 }))).toBe(true);
  });
});
