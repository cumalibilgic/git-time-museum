import { expect, test } from '@playwright/test';
import { MuseumApp } from './museum.ts';

test('without WebGL the museum opens as a list', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  const app = new MuseumApp(page);
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('3D graphics are not available');
  await page.getByRole('button', { name: 'Explore Demo Museum' }).click();
  await expect(app.museum).toHaveAttribute('data-ready', 'true');
  const list = page.getByRole('main', { name: 'Museum as a list' });
  await expect(list.getByRole('heading', { name: 'assets' })).toBeVisible();

  await page.getByRole('button', { name: 'First commit' }).click();
  await expect(list.getByRole('heading')).toHaveCount(1);
  await list.getByRole('button', { name: /README\.md/ }).click();
  await expect(app.panel.getByRole('heading', { name: 'README.md' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cinematic Tour' })).toBeDisabled();
});

test('the list view holds the same files as the 3D view', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  await page.keyboard.press('l');
  const list = page.getByRole('main', { name: 'Museum as a list' });
  await expect(list.locator('.exhibit-tile')).toHaveCount(64);
  await page.keyboard.press('l');
  await expect(list).toBeHidden();
  await app.settled();
});

test('reduced motion replaces walks with cuts', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const app = new MuseumApp(page);
  await app.openDemo();
  await app.canvas.evaluate((element) => {
    const seen = new Set<string>();
    Object.assign(window, { seenCameras: seen });
    new MutationObserver(() => seen.add(element.getAttribute('data-camera') ?? '')).observe(element, {
      attributeFilter: ['data-camera'],
    });
  });
  await app.goToHall('src');
  await expect(app.museum).toHaveAttribute('data-hall', 'src');
  const positions = await page.evaluate(
    () => (window as unknown as { seenCameras: Set<string> }).seenCameras.size,
  );
  expect(positions).toBeLessThanOrEqual(2);
});

test('the museum is usable with the keyboard alone', async ({ page }) => {
  const app = new MuseumApp(page);
  await page.goto('/?quality=low');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Explore Demo Museum' })).toBeFocused();
  await page.keyboard.press('Enter');
  await app.ready();
  await page.getByRole('button', { name: 'Go to docs' }).focus();
  await page.keyboard.press('Enter');
  await expect(app.museum).toHaveAttribute('data-hall', 'docs');
  await page.getByRole('button', { name: 'Help' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Help' })).toBeFocused();
});
