import { afterEach, describe, expect, it, vi } from 'vitest';
import { add, commit, history } from '../../shared/tests/fixtures.ts';
import { readLaunchOptions } from '../src/app/launchOptions.ts';
import { describeVisit, readVisit, type Visit } from '../src/app/navigation.ts';
import { createModel, createScene } from '../src/data/museumModel.ts';
import { safeFileName } from '../src/museum/export/download.ts';
import { findVideoFormat } from '../src/museum/export/recorder.ts';
import { createConcrete, createStoneFloor } from '../src/museum/materials/surfaceTextures.ts';
import { tileableNoise } from '../src/museum/materials/noise.ts';
import { fitText } from '../src/museum/text.ts';
import { densityBars } from '../src/timeline/density.ts';
import { formatDate } from '../src/timeline/format.ts';
import { describeSize, nextMajor } from '../src/timeline/events.ts';
import { nextPlaybackStep } from '../src/timeline/playback.ts';

describe('timeline helpers', () => {
  it('stops at the latest commit', () => {
    expect(nextPlaybackStep(0, 3)).toBe(1);
    expect(nextPlaybackStep(2, 3)).toBeNull();
    expect(nextPlaybackStep(0, 1)).toBeNull();
  });

  it('covers every commit once, however many bars fit', () => {
    const commits = Array.from({ length: 1000 }, (_, i) =>
      commit(`c${i}`, i === 500 ? [add('a'), add('b'), add('c')] : [add(`f${i}`)], {
        parents: i === 10 ? ['x', 'y'] : [],
      }),
    );
    const bars = densityBars(history(commits), new Set([999]), 180);
    expect(bars).toHaveLength(180);
    expect(bars[0]?.from).toBe(0);
    expect(bars.at(-1)?.to).toBe(999);
    bars.slice(1).forEach((bar, i) => {
      expect(bar.from).toBe((bars[i]?.to ?? 0) + 1);
    });
    expect(Math.max(...bars.map((bar) => bar.peak))).toBe(3);
    expect(bars.filter((bar) => bar.hasMerge)).toHaveLength(1);
    expect(bars.at(-1)?.hasMajor).toBe(true);
  });

  it('finds the nearest large commit in both directions', () => {
    const major = new Set([3, 9, 14]);
    expect(nextMajor(major, 9, 1)).toBe(14);
    expect(nextMajor(major, 9, -1)).toBe(3);
    expect(nextMajor(major, 14, 1)).toBeNull();
  });

  it('describes the character of a commit only when its changes are complete', () => {
    const changes = [add('a'), add('b'), add('c')];
    expect(describeSize(commit('a', changes))).toBe('3 files changed, mostly new files');
    expect(describeSize({ ...commit('a', changes), detail: 'partial' })).toBe('3 files changed');
    expect(describeSize({ ...commit('a', []), detail: 'unknown' })).toMatch(/not available/);
  });

  it('formats dates independently of the time zone of the reader', () => {
    expect(formatDate('2024-03-01T23:30:00Z')).toBe('Mar 1, 2024');
    expect(formatDate('broken')).toBe('Unknown date');
  });
});

describe('launch options', () => {
  it('reads known values and ignores everything else', () => {
    expect(readLaunchOptions('?quality=low&view=list')).toEqual({ quality: 'low', listView: true });
    expect(readLaunchOptions('?quality=ultra&view=x')).toEqual({ quality: null, listView: false });
  });
});

describe('navigation', () => {
  const restore = (visit: Visit): Visit | null => {
    const { search, state } = describeVisit(visit, '?quality=low');
    return readVisit(search, state);
  };

  it('restores every kind of museum after a reload', () => {
    const visits: Visit[] = [
      { source: { kind: 'demo' }, options: {} },
      { source: { kind: 'github', url: 'https://github.com/owner/name' }, options: { branch: 'next' } },
      { source: { kind: 'local', path: '/home/me/code' }, options: { maxCommits: 2000 } },
    ];
    for (const visit of visits) expect(restore(visit)).toEqual(visit);
  });

  it('keeps settings and never writes a local path into the address', () => {
    const visit: Visit = { source: { kind: 'local', path: '/home/me/secret' }, options: {} };
    expect(describeVisit(visit, '?demo=&quality=low').search).toBe('?local&quality=low');
    expect(describeVisit(null, '?github=a/b&quality=low').search).toBe('?quality=low');
    expect(describeVisit(null, '?demo').search).toBe('');
  });

  it('ignores addresses that do not name a museum', () => {
    for (const search of ['', '?local', '?github=', '?github=a/b/c', '?github=../x', '?github=//evil.example']) {
      expect(readVisit(search, null)).toBeNull();
    }
  });
});

describe('private names', () => {
  it('replaces the repository, folder, file and commit names shown in the museum', () => {
    const model = createModel(history([commit('a', [add('secret/plan.md')])], { name: 'classified' }));
    const { texts, state } = createScene(model, 0, true);
    const shown = [
      texts.repository(),
      ...[...state.halls.keys()].map((id) => texts.hall(id)),
      ...[...state.exhibits.values()].map((exhibit) => texts.exhibit(exhibit.id, exhibit.file.path)),
    ].join(' ');
    expect(shown).not.toMatch(/classified|secret|plan/);
  });
});

describe('export helpers', () => {
  it('creates safe file names', () => {
    expect(safeFileName('../we:ird/näme')).toBe('we-ird-näme');
    expect(safeFileName('///')).toBe('museum');
  });

  it('shortens long labels in the middle and keeps the extension', () => {
    const context = { measureText: (text: string) => ({ width: text.length }) } as CanvasRenderingContext2D;
    expect(fitText(context, 'short.ts', 20)).toBe('short.ts');
    const label = fitText(context, 'a-very-long-component-name.test.tsx', 20);
    expect(label).toHaveLength(20);
    expect(label).toMatch(/^a-very.*….*\.tsx$/);
  });
});

describe('video format', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  const recording = (...types: string[]): void => {
    vi.stubGlobal('MediaRecorder', { isTypeSupported: (type: string) => types.includes(type) });
    vi.stubGlobal('HTMLCanvasElement', { prototype: { captureStream: () => undefined } });
  };

  it('prefers WebM and falls back to MP4', () => {
    recording('video/mp4', 'video/webm');
    expect(findVideoFormat()?.extension).toBe('webm');
    recording('video/mp4');
    expect(findVideoFormat()).toEqual({ mimeType: 'video/mp4', extension: 'mp4' });
  });

  it('reports browsers that cannot record', () => {
    recording();
    expect(findVideoFormat()).toBeNull();
    vi.unstubAllGlobals();
    expect(findVideoFormat()).toBeNull();
  });
});

describe('generated surfaces', () => {
  it('are the same on every start', () => {
    expect(tileableNoise(64, 4, 3, 5)).toEqual(tileableNoise(64, 4, 3, 5));
  });

  it('tile without a visible seam', () => {
    const size = 128;
    const noise = tileableNoise(size, 4, 4, 9);
    const step = (a: number, b: number): number => Math.abs((noise[a] ?? 0) - (noise[b] ?? 0));
    let inside = 0;
    let seam = 0;
    for (let y = 0; y < size; y += 1) {
      seam = Math.max(seam, step(y * size, y * size + size - 1));
      for (let x = 1; x < size; x += 1) inside = Math.max(inside, step(y * size + x, y * size + x - 1));
    }
    expect(seam).toBeLessThanOrEqual(inside * 1.01);
  });

  it('have normals that point out of the surface', () => {
    for (const { normalMap } of [createConcrete(256), createStoneFloor(256)]) {
      const { data } = normalMap.image as { data: Uint8Array };
      let lowest = 255;
      for (let i = 2; i < data.length; i += 4) lowest = Math.min(lowest, data[i] ?? 0);
      expect(lowest).toBeGreaterThan(127);
    }
  });
});
