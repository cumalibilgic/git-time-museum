import { describe, expect, it } from 'vitest';
import {
  describeEvolution,
  fileCountSeries,
  findMajorCommits,
  summarizeCommit,
  Timeline,
} from '../src/index.ts';
import { add, commit, history, modify, remove, rename } from './fixtures.ts';

const paths = (timeline: Timeline, index: number) =>
  [...timeline.snapshot(index).files.keys()].sort();

describe('Timeline', () => {
  const timeline = new Timeline(
    history([
      commit('1', [add('README.md'), add('src/a.ts')]),
      commit('2', [modify('src/a.ts'), add('src/b.ts')]),
      commit('3', [rename('src/a.ts', 'lib/a.ts')]),
      commit('4', [remove('src/b.ts')]),
    ]),
  );

  it('reconstructs the tree after every commit', () => {
    expect(paths(timeline, -1)).toEqual([]);
    expect(paths(timeline, 0)).toEqual(['README.md', 'src/a.ts']);
    expect(paths(timeline, 1)).toEqual(['README.md', 'src/a.ts', 'src/b.ts']);
    expect(paths(timeline, 2)).toEqual(['README.md', 'lib/a.ts', 'src/b.ts']);
    expect(paths(timeline, 3)).toEqual(['README.md', 'lib/a.ts']);
  });

  it('keeps the identity and history of renamed files', () => {
    const before = timeline.snapshot(1).files.get('src/a.ts');
    const after = timeline.snapshot(3).files.get('lib/a.ts');
    expect(after?.life).toBe(before?.life);
    expect(before?.changeCount).toBe(2);
    expect(after).toMatchObject({ firstSeen: 0, lastChanged: 2, changeCount: 3 });
  });

  it('remembers removed files', () => {
    expect(timeline.removedBefore(2)).toEqual([]);
    expect(timeline.removedBefore(3)).toEqual([{ path: 'src/b.ts', removedAt: 3 }]);
  });

  it('handles swapped names and re-created files in one commit', () => {
    const swapped = new Timeline(
      history([
        commit('1', [add('a'), add('b')]),
        commit('2', [rename('a', 'b'), rename('b', 'a')]),
        commit('3', [remove('a')]),
        commit('4', [add('a')]),
      ]),
    );
    const first = swapped.snapshot(0).files;
    const second = swapped.snapshot(1).files;
    expect(second.get('a')?.life).toBe(first.get('b')?.life);
    expect(second.get('b')?.life).toBe(first.get('a')?.life);
    expect(swapped.snapshot(3).files.get('a')?.life).not.toBe(second.get('a')?.life);
  });

  it('does not invent an origin for files that predate the window', () => {
    const windowed = new Timeline(
      history([commit('9', [modify('old.ts')])], {
        baseline: { commitId: '8', files: ['old.ts', 'untouched.ts'] },
      }),
    );
    const { files } = windowed.snapshot(0);
    expect(files.get('old.ts')).toMatchObject({ firstSeen: null, lastChanged: 0, changeCount: 1 });
    expect(files.get('untouched.ts')).toMatchObject({ firstSeen: null, lastChanged: null });
  });

  it('clamps navigation to the loaded commits', () => {
    expect(timeline.clamp(-5)).toBe(0);
    expect(timeline.clamp(99)).toBe(3);
    expect(timeline.indexOf('3')).toBe(2);
  });
});

describe('commit summaries', () => {
  it('counts files and folders from the diff', () => {
    const timeline = new Timeline(
      history([
        commit('1', [add('README.md')]),
        commit('2', [add('src/core/a.ts'), add('docs/x.md'), modify('README.md')], {
          parents: ['1', 'side'],
        }),
        commit('3', [remove('docs/x.md')]),
      ]),
    );
    expect(summarizeCommit(timeline, 1)).toEqual({
      filesChanged: 3,
      added: 2,
      modified: 1,
      deleted: 0,
      renamed: 0,
      newFolders: 3,
      removedFolders: 0,
      isMerge: true,
    });
    expect(summarizeCommit(timeline, 2)).toMatchObject({ deleted: 1, removedFolders: 1 });
  });

  it('marks only commits that are large relative to the repository', () => {
    const many = Array.from({ length: 12 }, (_, i) => add(`f${i}`));
    const commits = [
      commit('1', [add('a')]),
      commit('2', many),
      commit('3', [modify('a')]),
      commit('4', [modify('a')]),
    ];
    expect(findMajorCommits(history(commits))).toEqual([1]);
    expect(findMajorCommits(history([]))).toEqual([]);
  });
});

describe('evolution', () => {
  const timeline = new Timeline(
    history(
      [
        commit('1', [add('src/a.ts'), add('src/b.ts')]),
        commit('2', [modify('src/a.ts'), remove('old.md')]),
      ],
      { baseline: { commitId: '0', files: ['old.md'] } },
    ),
  );

  it('measures only the selected range', () => {
    expect(describeEvolution(timeline, 0)).toMatchObject({ commits: 1, files: 3, folders: 1 });
    const report = describeEvolution(timeline, 1);
    expect(report.kinds).toEqual([{ kind: 'script', files: 2 }]);
    expect(report.mostChanged[0]).toEqual({ path: 'src/a.ts', changes: 2 });
  });

  it('matches the snapshot sizes', () => {
    const series = fileCountSeries(timeline);
    expect(series).toEqual([0, 1].map((index) => timeline.snapshot(index).files.size));
  });
});
