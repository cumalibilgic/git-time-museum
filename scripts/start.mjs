/** Starts the museum and builds it first when that has not happened yet. */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('..', import.meta.url);
const server = new URL('backend/dist/main.js', root);

if (!existsSync(new URL('node_modules', root))) {
  console.error('The dependencies are missing. Run "npm ci" first.');
  process.exit(1);
}
if (!existsSync(server) || !existsSync(new URL('frontend/dist/index.html', root))) {
  console.log('Building the museum once…');
  // npm passes the path of its own script, so no shell is needed on Windows.
  const { status } = spawnSync(
    process.execPath,
    [process.env.npm_execpath ?? 'npm', 'run', 'build', '--silent'],
    { cwd: fileURLToPath(root), stdio: ['ignore', 'ignore', 'inherit'] },
  );
  if (status !== 0) {
    console.error('The build failed. Run "npm run build" to see the details.');
    process.exit(1);
  }
}
await import(server.href);
