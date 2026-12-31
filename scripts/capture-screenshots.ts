/**
 * Takes the pictures of the README from the running application:
 *   npm run build && npm run screenshots
 * With `-- --tour` it also records the animation, which needs ffmpeg.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Page } from '@playwright/test';
import { BROWSER_OPTIONS, PROJECT_ROOT, startMuseum } from './support/museumServer.ts';

interface Shot {
  readonly name: string;
  readonly url?: string;
  readonly isPhone?: boolean;
  readonly prepare?: (page: Page) => Promise<void>;
  /** Saves the picture of the Share dialog instead of the screen. */
  readonly isShared?: boolean;
}

const settled = async (page: Page): Promise<void> => {
  // Give a click the chance to start a movement before waiting for its end.
  await page.waitForTimeout(150);
  await page.waitForSelector('canvas[data-settled=true]', { state: 'attached' });
};
const hall = (page: Page, name: string): Promise<void> =>
  page.getByRole('button', { name: `Go to ${name}`, exact: true }).click();

const SHOTS: readonly Shot[] = [
  { name: 'landing', url: '/?quality=high', prepare: (page) => page.waitForTimeout(1500).then(() => settled(page)) },
  { name: 'atrium' },
  {
    name: 'search',
    prepare: async (page) => {
      await page.keyboard.press('/');
      await page.keyboard.type('forecast');
    },
  },
  { name: 'hall', prepare: (page) => hall(page, 'assets') },
  {
    name: 'exhibit',
    prepare: async (page) => {
      await page.keyboard.press('l');
      await page.getByRole('button', { name: /^server\.py/ }).click();
      await page.keyboard.press('l');
    },
  },
  {
    name: 'time-machine',
    prepare: async (page) => {
      await page.getByRole('slider', { name: 'Selected commit' }).fill('11');
      await hall(page, 'src');
      await settled(page);
      await page.getByRole('tab', { name: 'Evolution' }).click();
    },
  },
  { name: 'building', prepare: (page) => page.keyboard.press('o') },
  {
    name: 'before-after',
    isShared: true,
    prepare: async (page) => {
      await page.getByRole('slider', { name: 'Selected commit' }).fill('11');
      await settled(page);
      await page.getByRole('button', { name: 'Share' }).click();
      await page.getByRole('combobox', { name: /^View/ }).selectOption('building');
      await page.getByRole('combobox', { name: /^Compare/ }).selectOption('previous');
    },
  },
  { name: 'phone', isPhone: true },
];

const output = join(PROJECT_ROOT, 'docs', 'images');
mkdirSync(output, { recursive: true });
const temporary = mkdtempSync(join(tmpdir(), 'gtm-pictures-'));
const museum = await startMuseum(4397);
const browser = await chromium.launch(BROWSER_OPTIONS);

async function open(url: string, isPhone: boolean, isStill: boolean): Promise<Page> {
  const context = await browser.newContext({
    viewport: isPhone ? { width: 390, height: 844 } : { width: 1440, height: 810 },
    hasTouch: isPhone,
    isMobile: isPhone,
    reducedMotion: isStill ? 'reduce' : 'no-preference',
  });
  // The offer of the introduction belongs to the first visit only.
  await context.addInitScript(() => {
    window.localStorage.setItem('gtm-welcome', 'done');
  });
  const page = await context.newPage();
  await page.goto(museum.url + url);
  if (url.includes('demo')) {
    await page.waitForSelector('[data-ready=true]');
    await settled(page);
  }
  return page;
}

async function saveDownload(page: Page, button: RegExp, path: string): Promise<void> {
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60_000 }),
    page.getByRole('button', { name: button }).click(),
  ]);
  await download.saveAs(path);
}

const ffmpeg = (...options: string[]): void => {
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...options]);
};

try {
  for (const { name, url = '/?demo&quality=high', isPhone = false, isShared = false, prepare } of SHOTS) {
    const page = await open(url, isPhone, true);
    await prepare?.(page);
    if (url.includes('demo')) await settled(page);
    const path = join(output, `${name}.jpg`);
    if (isShared) {
      // The browser that drew the picture also converts it, so nothing else is needed.
      const picture = join(temporary, `${name}.png`);
      await saveDownload(page, /Download PNG/, picture);
      const viewer = await page.context().newPage();
      await viewer.setViewportSize({ width: 1440, height: 810 });
      await viewer.goto(pathToFileURL(picture).href);
      await viewer.screenshot({ path, type: 'jpeg', quality: 88 });
    } else {
      await page.screenshot({ path, type: 'jpeg', quality: 86 });
    }
    console.log(`docs/images/${name}.jpg`);
    await page.context().close();
  }
  if (process.argv.includes('--tour')) {
    const page = await open('/?demo&quality=high', false, false);
    await page.getByRole('button', { name: 'Share' }).click();
    const video = join(temporary, 'tour.webm');
    await saveDownload(page, /Record 15 s Tour/, video);
    ffmpeg('-i', video, '-vf', 'fps=12,scale=720:-1:flags=lanczos', '-c:v', 'libwebp_anim', '-quality', '55', '-loop', '0', join(output, 'tour.webp'));
    console.log('docs/images/tour.webp');
  }
} finally {
  await browser.close();
  museum.stop();
  rmSync(temporary, { recursive: true, force: true });
}
