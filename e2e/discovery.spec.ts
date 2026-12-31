import { expect, test } from '@playwright/test';
import { MuseumApp } from './museum.ts';

test('large changes are one key apart', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  await page.keyboard.press('PageUp');
  await expect(app.museum).toHaveAttribute('data-commit', '11');
  await expect(app.museum).toContainText('Large move');
  await page.getByRole('tab', { name: 'Evolution' }).click();
  await expect(app.panel.getByRole('button', { name: /Refactor source tree/ })).toContainText('mostly moved files');
});
