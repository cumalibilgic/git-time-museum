import { expect, test } from '@playwright/test';
import { MuseumApp } from './museum.ts';

test('the interface fits a phone', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  const viewport = page.viewportSize();
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(viewport?.width ?? 0);
  await expect(app.panel).toBeHidden();
  for (const name of ['Cinematic Tour', 'Share', 'Side panel', 'Play', 'Reset Camera']) {
    await expect(page.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
  }

  await page.getByRole('button', { name: 'Side panel' }).tap();
  await expect(app.panel).toBeInViewport();
  await app.panel.getByRole('button', { name: /^docs\s*\d+ exhibits$/ }).tap();
  await expect(app.panel).toBeHidden();
  await expect(app.museum).toHaveAttribute('data-hall', 'docs');
});

test('the walking pad moves the visitor', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  await page.getByRole('button', { name: 'Free Explore' }).tap();
  const start = await app.camera();
  const forward = page.getByRole('button', { name: 'Walk forward' });
  await forward.dispatchEvent('pointerdown', { pointerId: 1, isPrimary: true });
  await expect.poll(() => app.camera()).not.toBe(start);
  await forward.dispatchEvent('pointerup', { pointerId: 1 });
  await app.settled();
});
