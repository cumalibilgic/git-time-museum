import { defineConfig, devices, type PlaywrightTestConfig } from '@playwright/test';
import { E2E } from './e2e/environment.ts';

// `PLAYWRIGHT_CHANNEL=chrome` uses an installed browser instead of the bundled
// Chromium. Machines without a graphics card render with SwiftShader.
const channel = process.env['PLAYWRIGHT_CHANNEL'];
const args = process.env['E2E_SOFTWARE_GL']
  ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  : ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

// `E2E_BROWSER=firefox` or `webkit` runs the desktop tests in that engine.
const browser = process.env['E2E_BROWSER'] ?? 'chromium';
if (browser !== 'chromium' && browser !== 'firefox' && browser !== 'webkit') {
  throw new Error(`Unknown E2E_BROWSER "${browser}".`);
}
const viewport = { width: 1280, height: 800 };
const chromium = { launchOptions: { args }, ...(channel ? { channel } : {}) };
type Projects = NonNullable<PlaywrightTestConfig['projects']>;
const chromiumProjects: Projects = [
  { name: 'desktop', testIgnore: 'mobile.spec.ts', use: { ...chromium, viewport } },
  { name: 'mobile', testMatch: 'mobile.spec.ts', use: { ...devices['Pixel 7'], ...chromium } },
];
const otherBrowser: Projects[number] = {
  name: browser,
  testIgnore: 'mobile.spec.ts',
  use: {
    browserName: browser,
    viewport,
    // Firefox turns WebGL 2 off on machines without a graphics card.
    ...(browser === 'firefox'
      ? { launchOptions: { firefoxUserPrefs: { 'webgl.force-enabled': true, 'gfx.blocklist.all': -1 } } }
      : {}),
  },
};

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  workers: process.env['CI'] ? 2 : 4,
  timeout: 60_000,
  expect: { timeout: 20_000 },
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: E2E.appUrl,
    trace: 'retain-on-failure',
    // Walks take seconds without a graphics card. Tests about motion turn it on.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: browser === 'chromium' ? chromiumProjects : [otherBrowser],
  webServer: {
    command: 'npx tsx e2e/server.ts',
    url: `${E2E.pagesUrl}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
