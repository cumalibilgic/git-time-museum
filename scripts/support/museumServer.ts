import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PROJECT_ROOT = fileURLToPath(new URL('../..', import.meta.url));

/** Starts the production build and waits until it answers. */
export async function startMuseum(
  port: number,
  options: readonly string[] = [],
): Promise<{ url: string; stop: () => void }> {
  if (!existsSync(join(PROJECT_ROOT, 'backend/dist/main.js'))) {
    throw new Error('Run "npm run build" first.');
  }
  const server = spawn(
    process.execPath,
    ['backend/dist/main.js', '--port', String(port), ...options],
    { cwd: PROJECT_ROOT, stdio: ['ignore', 'ignore', 'inherit'] },
  );
  const url = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 15_000;
  for (;;) {
    if (server.exitCode !== null) throw new Error('The server stopped during its start.');
    const isReady = await fetch(`${url}/api/status`).then((response) => response.ok, () => false);
    if (isReady) return { url, stop: () => void server.kill() };
    if (Date.now() > deadline) throw new Error('The server did not answer in time.');
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

/** Uses the graphics card where possible; see playwright.config.ts for the channel. */
export const BROWSER_OPTIONS = {
  args: [
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []),
  ],
  ...(process.env['PLAYWRIGHT_CHANNEL'] ? { channel: process.env['PLAYWRIGHT_CHANNEL'] } : {}),
};
