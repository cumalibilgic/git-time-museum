import { describe, expect, it } from 'vitest';
import { add, commit, history, modify, remove, rename } from '../../shared/tests/fixtures.ts';
import { createModel, createScene } from '../src/data/museumModel.ts';
import { motionsBetween } from '../src/museum/exhibits/motions.ts';

const model = createModel(
  history([
    commit('a', [add('src/a.ts'), add('src/b.ts'), add('src/c.ts')]),
    commit('b', [modify('src/a.ts'), remove('src/b.ts'), rename('src/c.ts', 'lib/c.ts')]),
    commit('c', [rename('lib/c.ts', 'src/c.ts'), add('src/d.ts')]),
  ]),
);
const slots = (index: number, hall: string): Map<string, number> =>
  new Map(createScene(model, index, false).state.halls.get(hall)?.exhibits.map((e) => [e.id, e.slot]) ?? []);
const motions = (from: number, to: number, hall: string) => {
  const state = createScene(model, to, false).state.halls.get(hall);
  if (!state) throw new Error('missing hall');
  return motionsBetween(slots(from, hall), state, to > from);
};

describe('movements between two commits', () => {
  it('follow the recorded changes', () => {
    const { arriving, leaving } = motions(0, 1, 'src');
    expect(arriving.size).toBe(0);
    expect(Object.fromEntries(leaving)).toEqual({ f1: 'sink', f2: 'lift' });
  });

  it('let new files rise and moved files arrive from above', () => {
    expect(Object.fromEntries(motions(1, 2, 'src').arriving)).toEqual({ f2: 'settle', f3: 'rise' });
  });

  it('never repeat a removal when the visitor goes back', () => {
    expect(motions(2, 1, 'src').leaving.size).toBe(0);
  });
});
