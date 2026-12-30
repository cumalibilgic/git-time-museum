import { readFileSync } from 'node:fs';
import { Timeline } from '@git-time-museum/shared';
import { expect, it } from 'vitest';
import { buildDemo, DEMO_FILE } from '../../scripts/build-demo.ts';

it('rebuilds the bundled demo with identical commit ids', async () => {
  const bundled = JSON.parse(readFileSync(DEMO_FILE, 'utf8')) as unknown;
  const rebuilt = await buildDemo();
  expect(rebuilt).toEqual(bundled);

  const files = new Timeline(rebuilt).snapshot(rebuilt.commits.length - 1).files;
  const folders = new Set([...files.keys()].map((path) => path.split('/')[0]));
  for (const folder of ['src', 'api', 'visualization', 'tests', 'docs', 'assets']) {
    expect(folders).toContain(folder);
  }
});
