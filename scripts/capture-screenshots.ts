/**
 * Takes the pictures of the README from the running application:
 *   npm run build && npm run screenshots
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import { BROWSER_OPTIONS, PROJECT_ROOT, startMuseum } from './support/museumServer.ts';

interface Shot {
  readonly name: string;
  readonly url?: string;
  readonly isPhone?: boolean;
  readonly prepare?: (page: Page) => Promise<void>;
}

const settled = async (page: Page): Promise<void> => {
  // Give a click the chance to start a movement before waiting for its end.
  await page.waitForTimeout(150);
  await page.waitForSelector('canvas[data-settled=true]', { state: 'attached' });
};
const hall = (page: Page, name: string): Promise<void> =>
  page.getByRole('button', { name: `Go to ${name}`, exact: true }).click();

const SHOTS: readonly Shot[] = [
  { name: 'landing', url: '/?quality=high', prepare: (page) => page.waitForTimeout(3000) },
  { name: 'atrium' },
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
  { name: 'phone', isPhone: true },
];

const output = join(PROJECT_ROOT, 'docs', 'images');
mkdirSync(output, { recursive: true });
const museum = await startMuseum(4397);
const browser = await chromium.launch(BROWSER_OPTIONS);
try {
  for (const { name, url = '/?demo&quality=high', isPhone = false, prepare } of SHOTS) {
    const context = await browser.newContext({
      viewport: isPhone ? { width: 390, height: 844 } : { width: 1440, height: 810 },
      hasTouch: isPhone,
      isMobile: isPhone,
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    await page.goto(museum.url + url);
    if (url.includes('demo')) {
      await page.waitForSelector('[data-ready=true]');
      await settled(page);
    }
    await prepare?.(page);
    if (url.includes('demo')) await settled(page);
    await page.screenshot({ path: join(output, `${name}.jpg`), type: 'jpeg', quality: 86 });
    console.log(`docs/images/${name}.jpg`);
    await context.close();
  }
} finally {
  await browser.close();
  museum.stop();
}
