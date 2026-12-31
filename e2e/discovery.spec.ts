import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { MuseumApp } from './museum.ts';

test('a file is found by its path and opened in its hall', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  await page.keyboard.press('/');
  const dialog = page.getByRole('dialog', { name: 'Find a file' });
  await expect(dialog.getByRole('searchbox')).toBeFocused();
  await dialog.getByRole('searchbox').fill('api/server');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(app.panel.getByRole('heading', { name: 'server.py' })).toBeVisible();
  await expect(app.museum).toHaveAttribute('data-hall', 'api');
  await expect(app.museum).toHaveAttribute('data-commit', '21');
});

test('a removed file leads to the last commit that has it', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  await page.getByRole('button', { name: 'Find a file' }).click();
  await page.getByRole('searchbox').fill('depthMap.ts');
  const result = page.getByRole('dialog').getByRole('button', { name: /Removed in commit/ });
  await result.first().click();
  await expect(app.museum).toHaveAttribute('data-commit', '17');
  await expect(app.panel.getByRole('heading', { name: 'depthMap.ts' })).toBeVisible();
  await expect(app.panel.getByRole('button', { name: 'Focus Exhibit' })).toBeVisible();

  // One commit later the panel says what happened and offers the way back.
  await page.getByRole('button', { name: 'Next commit' }).click();
  await expect(app.panel).toContainText('Removed by the selected commit');
  await app.panel.getByRole('button', { name: 'Visit before the removal' }).click();
  await expect(app.museum).toHaveAttribute('data-commit', '17');
});

test('hidden names stay hidden in the search', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  await page.getByRole('button', { name: 'View settings' }).click();
  await page.getByLabel(/Hide names/).check();
  await page.getByRole('button', { name: 'Find a file' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('searchbox').fill('server');
  await expect(dialog).toContainText('No file of the loaded history fits');
  await dialog.getByRole('searchbox').fill('exhibit');
  await expect(dialog.getByRole('button', { name: /^Exhibit/ }).first()).toBeVisible();
  await expect(dialog).not.toContainText('server');
  await dialog.getByRole('button', { name: 'Commits' }).click();
  await dialog.getByRole('searchbox').fill('');
  await expect(dialog.getByRole('button', { name: /^Commit 22/ })).toBeVisible();
  await expect(dialog).not.toContainText('stable release');
});

test('large changes are one key apart', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  await page.keyboard.press('PageUp');
  await expect(app.museum).toHaveAttribute('data-commit', '11');
  await expect(app.museum).toContainText('Large move');
  await page.getByRole('tab', { name: 'Evolution' }).click();
  await expect(app.panel.getByRole('button', { name: /Refactor source tree/ })).toContainText('mostly moved files');
});

test('the introduction leads through the museum step by step', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  const card = page.getByRole('region', { name: 'Introduction' });
  await card.getByRole('button', { name: 'Show me' }).click();
  await expect(card).toContainText('History builds the museum');
  await card.getByRole('button', { name: 'Next' }).click();
  await expect(app.museum).toHaveAttribute('data-commit', '21');
  await card.getByRole('button', { name: /Take me to/ }).click();
  await card.getByRole('button', { name: 'Show me one' }).click();
  await expect(card).toContainText('Now travel through time');
  await card.getByRole('button', { name: 'Start exploring' }).click();
  await expect(card).toBeHidden();
  // The next visit does not offer it again.
  expect(await page.evaluate(() => window.localStorage.getItem('gtm-welcome'))).toBe('done');
});

test('the introduction can be skipped and started again', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  const card = page.getByRole('region', { name: 'Introduction' });
  await card.getByRole('button', { name: 'Show me' }).click();
  await card.getByRole('button', { name: 'Skip introduction' }).click();
  await expect(card).toBeHidden();

  await page.reload();
  await app.ready();
  await expect(card).toBeHidden();
  await page.getByRole('button', { name: 'Help' }).click();
  await page.getByRole('button', { name: 'Start the introduction' }).click();
  await card.getByRole('button', { name: 'Skip introduction' }).click();
  await expect(card).toBeHidden();
  await expect(app.museum).toHaveAttribute('data-commit', '21');
});

test('two commits are compared in one picture', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  const before = await app.camera();
  await page.getByRole('button', { name: 'Share' }).click();
  await page.getByRole('combobox', { name: /^View/ }).selectOption('building');
  await page.getByRole('combobox', { name: /^Compare/ }).selectOption('first');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download PNG' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('ocean-research-platform-commits-1-22.png');
  const file = await readFile(await download.path());
  expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([1920, 1080]);
  // The visitor stays where and when they were.
  await page.keyboard.press('Escape');
  await expect(app.museum).toHaveAttribute('data-commit', '21');
  expect(await app.camera()).toBe(before);
});
