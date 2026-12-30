import { defineConfig, devices } from '@playwright/test';
import { E2E } from './e2e/environment.ts';

// `PLAYWRIGHT_CHANNEL=chrome` uses an installed browser instead of the bundled
// Chromium. Machines without a graphics card render with SwiftShader.
const channel = process.env['PLAYWRIGHT_CHANNEL'];
const args = process.env['E2E_SOFTWARE_GL']
  ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  : ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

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
    launchOptions: { args },
    ...(channel ? { channel } : {}),
  },
  projects: [
    {
      name: 'desktop',
      testIgnore: 'mobile.spec.ts',
      use: { viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'mobile',
      testMatch: 'mobile.spec.ts',
      use: { ...devices['Pixel 7'], ...(channel ? { channel } : {}) },
    },
  ],
  webServer: {
    command: 'npx tsx e2e/server.ts',
    url: `${E2E.pagesUrl}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
