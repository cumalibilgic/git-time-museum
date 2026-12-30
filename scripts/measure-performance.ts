/**
 * Measures loading and drawing on this machine, with the demo and with a
 * generated repository:
 *   npm run build && npm run measure -- [files] [commits]
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import { BROWSER_OPTIONS, startMuseum } from './support/museumServer.ts';

const files = Number(process.argv[2] ?? 5000);
const commits = Number(process.argv[3] ?? 1000);

/** Writes a history through `git fast-import`, which takes seconds, not hours. */
function generateRepository(path: string): void {
  const lines: string[] = [];
  const perCommit = Math.ceil(files / commits);
  const pathOf = (i: number): string =>
    `packages/area-${i % 12}/module-${i % 60}/part-${i % 3}/file-${i}.${['ts', 'css', 'md', 'json', 'py'][i % 5]}`;
  for (let c = 0; c < commits; c += 1) {
    const message = `Commit ${c + 1}`;
    lines.push('commit refs/heads/main');
    lines.push(`committer Generator <generator@example.invalid> ${1_600_000_000 + c * 3600} +0000`);
    lines.push(`data ${message.length}`, message);
    for (let f = c * perCommit; f < Math.min(files, (c + 1) * perCommit); f += 1) {
      const content = `file ${f}`;
      lines.push(`M 100644 inline ${pathOf(f)}`, `data ${content.length}`, content);
    }
    const changed = `change ${c}`;
    lines.push(`M 100644 inline ${pathOf((c * 7919) % ((c + 1) * perCommit))}`, `data ${changed.length}`, changed);
  }
  execFileSync('git', ['init', '--quiet', '--initial-branch=main', path]);
  execFileSync('git', ['-C', path, 'fast-import', '--quiet'], { input: `${lines.join('\n')}\n` });
}

async function measureWalk(page: Page): Promise<string> {
  await page.keyboard.down('w');
  // No named functions here: tsx would add a helper that the page does not have.
  const frames = await page.evaluate(async () => {
    const times: number[] = [];
    const start = performance.now();
    let last = start;
    while (last - start < 4000) {
      const now = await new Promise<number>((resolve) => requestAnimationFrame(resolve));
      times.push(now - last);
      last = now;
    }
    return times;
  });
  await page.keyboard.up('w');
  frames.sort((a, b) => a - b);
  const slowest = frames[Math.floor(frames.length * 0.95)] ?? 0;
  return `${(frames.length / 4).toFixed(0)} frames/s, 95 % of frames within ${slowest.toFixed(1)} ms`;
}

const sandbox = mkdtempSync(join(tmpdir(), 'git-time-museum-measure-'));
const repository = join(sandbox, 'generated');
generateRepository(repository);
const museum = await startMuseum(4394, ['--repo', repository]);
const browser = await chromium.launch(BROWSER_OPTIONS);
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(museum.url);
  const graphics = await page.evaluate(() => {
    const context = document.createElement('canvas').getContext('webgl2');
    const info = context?.getExtension('WEBGL_debug_renderer_info');
    return info ? String(context?.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown';
  });
  console.log(`CPU: ${cpus()[0]?.model ?? 'unknown'}\nGPU: ${graphics}\nBrowser: ${browser.version()}, 1920 x 1080`);

  for (const quality of ['high', 'medium', 'low']) {
    const start = Date.now();
    await page.goto(`${museum.url}/?demo&quality=${quality}`);
    await page.waitForSelector('canvas[data-settled=true][data-camera]', { state: 'attached' });
    console.log(`Demo, ${quality}: ready after ${Date.now() - start} ms, ${await measureWalk(page)}`);
  }

  const start = Date.now();
  const response = await fetch(`${museum.url}/api/local/open`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: repository }),
  });
  const size = (await response.arrayBuffer()).byteLength;
  console.log(
    `Generated, ${files} files and ${commits} commits: read by the server in ${Date.now() - start} ms, ${(size / 1e6).toFixed(1)} MB`,
  );

  await page.goto(`${museum.url}/?quality=high`);
  await page.getByRole('button', { name: 'Open Local Repository' }).click();
  const opened = Date.now();
  await page.getByRole('button', { name: 'Open Repository' }).click();
  await page.waitForSelector('[data-ready=true]', { timeout: 60_000 });
  await page.waitForSelector('canvas[data-settled=true]', { state: 'attached' });
  console.log(`Generated, high: shown ${Date.now() - opened} ms after opening, ${await measureWalk(page)}`);

  const step = await page.evaluate(async () => {
    const button = document.querySelector<HTMLButtonElement>('[aria-label="Previous commit"]');
    const times: number[] = [];
    for (let i = 0; i < 20; i += 1) {
      const before = performance.now();
      button?.click();
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
      times.push(performance.now() - before);
    }
    return times.sort((a, b) => a - b)[10] ?? 0;
  });
  console.log(`Generated, one commit back: ${step.toFixed(0)} ms (median of 20)`);
} finally {
  await browser.close();
  museum.stop();
  rmSync(sandbox, { recursive: true, force: true, maxRetries: 5 });
}
