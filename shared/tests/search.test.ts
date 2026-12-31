import { describe, expect, it } from 'vitest';
import { fileEvents, natureOf, searchFiles, Timeline, visitIndex } from '../src/index.ts';
import { add, commit, history, modify, remove, rename } from './fixtures.ts';

const timeline = new Timeline(
  history([
    commit('a', [add('src/map.ts'), add('src/old-map.ts'), add('README.md')]),
    commit('b', [modify('src/map.ts'), remove('src/old-map.ts')]),
    commit('c', [rename('src/map.ts', 'lib/chart.ts')]),
    commit('d', [add('lib/map-view.ts')]),
  ]),
);
const paths = (query: string, index: number): string[] =>
  searchFiles(timeline, query, index).matches.map(({ span, presence }) => `${span.path} ${presence}`);

describe('searchFiles', () => {
  it('finds files that exist, are gone or do not exist yet', () => {
    expect(paths('map', 1)).toEqual(['src/map.ts present', 'lib/map-view.ts future', 'src/old-map.ts removed']);
    expect(paths('src/old', 3)).toEqual(['src/old-map.ts removed']);
  });

  it('finds moved files by an earlier path and names that path', () => {
    const { matches } = searchFiles(timeline, 'src/map.ts', 3);
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({ presence: 'present', otherPath: 'src/map.ts', span: { path: 'lib/chart.ts' } });
  });

  it('accepts several words, any case and Windows paths', () => {
    expect(paths('VIEW lib', 3)).toEqual(['lib/map-view.ts present']);
    expect(paths('.\\lib\\map', 3)).toEqual(['lib/map-view.ts present']);
    expect(paths('  ', 3)).toEqual([]);
  });

  it('reports how many files fit beyond the limit', () => {
    expect(searchFiles(timeline, 'ts', 3, { limit: 1 })).toMatchObject({ total: 3, matches: [{}] });
  });

  it('never searches the real paths while names are hidden', () => {
    const nameOf = (): string => 'Exhibit';
    expect(searchFiles(timeline, 'map', 3, { nameOf }).total).toBe(0);
    expect(searchFiles(timeline, 'exhibit', 3, { nameOf }).total).toBe(4);
  });
});

describe('the life of a file', () => {
  it('lists every recorded change in order', () => {
    const [map, old] = timeline.lives;
    expect(map && fileEvents(map)).toEqual([
      { index: 0, kind: 'added', path: 'src/map.ts' },
      { index: 1, kind: 'modified', path: 'src/map.ts' },
      { index: 2, kind: 'renamed', path: 'lib/chart.ts', previousPath: 'src/map.ts' },
    ]);
    expect(old && fileEvents(old).map(({ kind }) => kind)).toEqual(['added', 'deleted']);
  });

  it('leads to a commit at which the file exists', () => {
    for (const life of timeline.lives) {
      for (let index = 0; index < timeline.length; index += 1) {
        const target = visitIndex(life, index);
        expect(life.spans.some((span) => span.from <= target && target < span.to)).toBe(true);
      }
    }
  });

  it('is found again by its id', () => {
    for (const life of timeline.lives) expect(timeline.life(life.id)).toBe(life);
    expect(timeline.life('f99')).toBeUndefined();
    expect(timeline.life('')).toBeUndefined();
  });
});

describe('natureOf', () => {
  it('names a kind of change only when it is the majority', () => {
    expect(natureOf(commit('x', [rename('a', 'b'), rename('c', 'd'), add('e')]))).toBe('renamed');
    expect(natureOf(commit('x', [remove('a'), add('e')]))).toBe('mixed');
    expect(natureOf(commit('x', []))).toBe('mixed');
    expect(natureOf(commit('x', [add('a')], { detail: 'partial' }))).toBe('mixed');
  });
});
