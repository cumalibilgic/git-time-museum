import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { MuseumApp } from './museum.ts';

test.use({ contextOptions: { reducedMotion: 'no-preference' } });

test('the cinematic tour plays, pauses and ends', async ({ page }) => {
  // A tour lets at most half a second pass per frame, so slow machines need longer for a shot.
  test.slow();
  const app = new MuseumApp(page);
  await app.openDemo();
  await page.getByRole('button', { name: 'Cinematic Tour' }).click();
  await expect(app.museum).toHaveAttribute('data-tour', 'tour');
  await expect(app.museum).toHaveAttribute('data-commit', '0');
  await expect(app.panel).toBeHidden();
  await expect(page.getByRole('group', { name: 'Tour' })).toContainText('2 / 8', { timeout: 60_000 });

  await page.getByRole('button', { name: 'Pause Tour' }).click();
  await app.settled();
  const paused = await app.camera();
  await page.getByRole('button', { name: 'Resume Tour' }).click();
  await expect.poll(() => app.camera()).not.toBe(paused);

  await page.getByRole('button', { name: 'End Tour' }).click();
  await expect(app.museum).toHaveAttribute('data-tour', 'idle');
  await expect(app.panel).toBeVisible();
});

test('a picture is saved as PNG in the chosen size', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  await page.getByRole('button', { name: 'Share' }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download PNG' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('ocean-research-platform-commit-22.png');
  const file = await readFile(await download.path());
  expect(file.subarray(1, 4).toString()).toBe('PNG');
  expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([1920, 1080]);
  expect(file.length).toBeGreaterThan(200_000);
});

test('private names stay out of the interface and the file name', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  await page.getByRole('button', { name: 'Share' }).click();
  await page.getByLabel(/Hide all names/).check();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download PNG' }).click(),
  ]);
  expect(download.suggestedFilename()).not.toContain('ocean');
  await page.keyboard.press('Escape');
  await expect(app.museum).not.toContainText('ocean-research-platform');
  await expect(app.museum).not.toContainText('Prepare the first stable release');
});

test('a short tour is recorded as a video', async ({ page }) => {
  test.setTimeout(120_000);
  const app = new MuseumApp(page);
  await app.openDemo();
  await page.getByRole('button', { name: 'Share' }).click();
  const record = page.getByRole('button', { name: /Record 15 s Tour/ });
  if (await page.evaluate(() => typeof MediaRecorder === 'undefined')) {
    // WebKit for Windows and Linux can lack the recorder that Safari has.
    await expect(record).toBeDisabled();
    await expect(page.getByRole('dialog')).toContainText('This browser cannot record video');
    return;
  }
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 90_000 }),
    record.click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^ocean-research-platform-tour\.(webm|mp4)$/);
  const file = await readFile(await download.path());
  if (download.suggestedFilename().endsWith('.webm')) {
    expect(file.subarray(0, 4).toString('hex')).toBe('1a45dfa3');
  } else {
    expect(file.subarray(4, 8).toString('latin1')).toBe('ftyp');
  }
  expect(file.length).toBeGreaterThan(100_000);
  await expect(app.museum).toHaveAttribute('data-tour', 'idle');
});
