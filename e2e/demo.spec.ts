import { expect, test } from '@playwright/test';
import { MuseumApp } from './museum.ts';

test('the landing page offers three ways into the museum', async ({ page }) => {
  await page.goto('/?quality=low');
  await expect(page.getByRole('heading', { name: 'Git Time Museum' })).toBeVisible();
  for (const name of ['Explore Demo Museum', 'Open Local Repository', 'Explore GitHub Repository']) {
    await expect(page.getByRole('button', { name })).toBeEnabled();
  }
});

test('the demo opens in 3D without contacting another host', async ({ page }) => {
  const foreign: string[] = [];
  const problems: string[] = [];
  page.on('request', (request) => {
    const { protocol, hostname } = new URL(request.url());
    if (protocol.startsWith('http') && hostname !== '127.0.0.1') foreign.push(request.url());
  });
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  const app = new MuseumApp(page);
  await app.openDemo();
  await expect(app.panel).toContainText('19 halls, 64 files at commit 22');
  expect(await app.countColours()).toBeGreaterThan(40);
  expect(foreign).toEqual([]);
  expect(problems).toEqual([]);
});

test('halls can be reached from the list and from the map', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  await app.goToHall('assets');
  await expect(app.museum).toHaveAttribute('data-hall', 'assets');
  await expect(page.getByRole('heading', { name: 'assets', level: 1 })).toBeVisible();

  const before = await app.camera();
  await page.getByRole('button', { name: 'Go to docs' }).click();
  await expect(app.museum).toHaveAttribute('data-hall', 'docs');
  await expect.poll(() => app.camera()).not.toBe(before);
});

test('the visitor walks to a hall without jumps', async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // A small picture draws enough frames even without a graphics card.
  await page.setViewportSize({ width: 900, height: 480 });
  const app = new MuseumApp(page);
  await app.openDemo();
  await app.canvas.evaluate((element) => {
    const cameras: string[] = [];
    Object.assign(window, { cameras });
    new MutationObserver(() => cameras.push(element.getAttribute('data-camera') ?? '')).observe(element, {
      attributeFilter: ['data-camera'],
    });
  });
  await app.panel.getByRole('button', { name: /^docs/ }).click();
  // The arrival is covered by a unit test; drawing the whole walk takes minutes
  // without a graphics card.
  const read = (): Promise<string[]> =>
    page.evaluate(() => (window as unknown as { cameras: string[] }).cameras);
  await expect.poll(async () => (await read()).length, { timeout: 90_000 }).toBeGreaterThan(12);
  const cameras = await read();
  const points = cameras.map((camera) => camera.split(',').map(Number));
  points.slice(1).forEach(([x = 0, z = 0], i) => {
    expect(Math.hypot(x - (points[i]?.[0] ?? 0), z - (points[i]?.[1] ?? 0))).toBeLessThan(1.5);
  });
});

test('exhibits can be selected in 3D and show their history', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo('&view=list');
  await page.getByRole('button', { name: /^README\.md/ }).click();
  await expect(app.panel.getByRole('heading', { name: 'README.md' })).toBeVisible();
  await expect(app.panel).toContainText('Start the Ocean Research Platform');

  await page.getByRole('button', { name: 'List view' }).click();
  await app.settled();
  await page.getByRole('button', { name: 'Focus Exhibit' }).first().click();
  await app.settled();
  // Its neighbour stands to the right of the focused exhibit.
  await app.canvas.click({ position: { x: 880, y: 470 } });
  await expect(app.panel.getByRole('heading', { name: 'README.md' })).toBeHidden();
  await expect(app.panel.getByRole('button', { name: 'Focus Exhibit' })).toBeVisible();
});

test('the timeline moves the whole museum through time', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  const slider = page.getByRole('slider', { name: 'Selected commit' });
  await expect(slider).toHaveValue('21');

  await page.getByRole('button', { name: 'First commit' }).click();
  await expect(app.museum).toHaveAttribute('data-commit', '0');
  await expect(app.panel).toContainText('1 hall, 4 files at commit 1');

  await page.getByRole('button', { name: 'Next commit' }).click();
  await expect(app.museum).toHaveAttribute('data-commit', '1');
  await slider.fill('11');
  await expect(slider).toHaveAttribute('aria-valuetext', /Refactor source tree/);
  await expect(app.panel).toContainText('files at commit 12');

  await page.getByRole('button', { name: 'Find a commit' }).click();
  await page.getByRole('dialog').getByRole('textbox').or(page.getByRole('dialog').getByRole('searchbox')).fill('stable');
  await page.getByRole('dialog').getByRole('button', { name: /first stable release/ }).click();
  await expect(app.museum).toHaveAttribute('data-commit', '21');
});

test('history plays and pauses', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  await page.getByRole('button', { name: 'First commit' }).click();
  await page.getByLabel('Playback speed').selectOption('4');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect
    .poll(async () => Number(await app.museum.getAttribute('data-commit')))
    .toBeGreaterThanOrEqual(2);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  const paused = await app.museum.getAttribute('data-commit');
  // At this speed several commits would pass during the observed time.
  const changes = await app.museum.evaluate(
    (element) =>
      new Promise<number>((resolve) => {
        let count = 0;
        const observer = new MutationObserver((records) => (count += records.length));
        observer.observe(element, { attributeFilter: ['data-commit'] });
        setTimeout(() => {
          observer.disconnect();
          resolve(count);
        }, 1500);
      }),
  );
  expect(changes).toBe(0);
  await expect(app.museum).toHaveAttribute('data-commit', paused ?? '');
});

test('Reset Camera returns to the entrance', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  const entrance = await app.camera();
  await app.goToHall('docs');
  expect(await app.camera()).not.toBe(entrance);
  await page.getByRole('button', { name: 'Reset Camera' }).click();
  await expect.poll(() => app.camera()).toBe(entrance);
  await expect(app.museum).toHaveAttribute('data-hall', '');
});

test('walking with the keyboard stops at the walls', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  const start = await app.camera();
  await page.keyboard.down('w');
  await expect.poll(() => app.camera()).not.toBe(start);
  await page.keyboard.up('w');
  await app.settled();
  await page.keyboard.down('Shift');
  await page.keyboard.down('a');
  const x = async (): Promise<number> => Number((await app.camera()).split(',')[0]);
  await expect.poll(async () => Math.abs(await x())).toBeGreaterThan(4);
  await page.keyboard.up('a');
  await page.keyboard.up('Shift');
  await app.settled();
  expect(Math.abs(await x())).toBeLessThan(8);
});

test('the evolution panel follows the selected commit', async ({ page }) => {
  const app = new MuseumApp(page);
  await app.openDemo();
  await page.getByRole('tab', { name: 'Evolution' }).click();
  await expect(app.panel).toContainText('64 files after commit 22');
  await page.keyboard.press('Home');
  await expect(app.panel).toContainText('4 files after commit 1,');
});
