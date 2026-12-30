import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { E2E, SANDBOX } from './environment.ts';
import { MuseumApp } from './museum.ts';

test('a local repository opens with its real history', async ({ page }) => {
  const app = new MuseumApp(page);
  await page.goto('/?quality=low');
  await page.getByRole('button', { name: 'Open Local Repository' }).click();
  await page.getByRole('button', { name: /lighthouse/ }).click();
  await app.ready();
  await expect(app.panel).toContainText('3 halls, 3 files at commit 3');
  await expect(app.museum).toContainText('Move the lamp');
  await expect(app.museum).toContainText('1 file moved');
  await page.getByRole('tab', { name: 'Source' }).click();
  await expect(app.panel).toContainText('lighthouse');
});

test('a repository outside the allowed folders is refused', async ({ page }) => {
  await page.goto('/?quality=low');
  await page.getByRole('button', { name: 'Open Local Repository' }).click();
  await page.getByLabel('Repository path').fill(SANDBOX.outside);
  await page.getByRole('button', { name: 'Open Repository' }).click();
  await expect(page.getByRole('alert')).toContainText(/allowed/i);
  await expect(page.getByRole('heading', { name: 'Git Time Museum' })).toBeVisible();
});

test('reload and back keep the museum', async ({ page }) => {
  const app = new MuseumApp(page);
  await page.goto('/?quality=low');
  await page.getByRole('button', { name: 'Open Local Repository' }).click();
  await page.getByRole('button', { name: /lighthouse/ }).click();
  await app.ready();
  expect(page.url()).not.toContain('lighthouse');

  await page.reload();
  await app.ready();
  await expect(app.museum).toContainText('Move the lamp');

  await page.goBack();
  await expect(page.getByRole('button', { name: 'Explore Demo Museum' })).toBeVisible();
  await page.goForward();
  await app.ready();
  await expect(app.museum).toContainText('Move the lamp');
});

// The GitHub API itself is covered by backend tests; no test uses the network.
test('a GitHub repository opens from its address', async ({ page }) => {
  const demo = JSON.parse(
    await readFile(new URL('../demo/ocean-research-platform.json', import.meta.url), 'utf8'),
  ) as Record<string, unknown>;
  let requested: unknown;
  await page.route('**/api/github/open', async (route) => {
    requested = route.request().postDataJSON();
    await route.fulfill({
      json: { ...demo, name: 'example/tides', source: { kind: 'github', location: 'https://github.com/example/tides' } },
    });
  });
  const app = new MuseumApp(page);
  await page.goto('/?quality=low');
  await page.getByRole('button', { name: 'Explore GitHub Repository' }).click();
  const address = page.getByLabel('Repository address');
  await address.fill('https://example.com/not/github');
  await page.getByRole('button', { name: 'Explore Repository' }).click();
  await expect(page.getByRole('alert')).toContainText('https://github.com/owner/repository');

  await address.fill('github.com/example/tides/tree/main');
  await page.getByRole('button', { name: 'Explore Repository' }).click();
  await app.ready();
  expect(requested).toMatchObject({ url: 'https://github.com/example/tides' });
  await expect(app.museum).toContainText('example/tides');
  expect(page.url()).toContain('github=example/tides');
});

test('a GitHub rate limit is explained', async ({ page }) => {
  await page.route('**/api/github/open', (route) =>
    route.fulfill({
      status: 429,
      json: { error: { code: 'GITHUB_RATE_LIMIT', message: 'The GitHub limit is used up.', hint: 'Try again at 10:00.' } },
    }),
  );
  await page.goto('/?quality=low');
  await page.getByRole('button', { name: 'Explore GitHub Repository' }).click();
  await page.getByLabel('Repository address').fill('https://github.com/example/tides');
  await page.getByRole('button', { name: 'Explore Repository' }).click();
  await expect(page.getByRole('alert')).toContainText('The GitHub limit is used up.');
  await expect(page.getByRole('alert')).toContainText('Try again at 10:00.');
});

test('the static build works below a project path', async ({ page }) => {
  const app = new MuseumApp(page);
  await page.goto(`${E2E.pagesUrl}?quality=low`);
  await page.getByRole('button', { name: 'Open Local Repository' }).click();
  await expect(page.getByRole('dialog')).toContainText(/computer|locally/i);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Explore Demo Museum' }).click();
  await app.ready();
  await expect(app.panel).toContainText('19 halls, 64 files at commit 22');
});
