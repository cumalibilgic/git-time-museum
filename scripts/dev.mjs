/**
 * Starts the API server and Vite together. Options are passed to the server:
 *   npm run dev -- --allow <directory>
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

// Vite quits when its standard input ends, so both get a pipe that stays open.
const options = { cwd: root, stdio: ['pipe', 'inherit', 'inherit'] };
const children = [
  spawn(process.execPath, ['--import', 'tsx', 'backend/src/main.ts', ...process.argv.slice(2)], options),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'frontend'], options),
];

let stopping = false;
const stop = (code) => {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exitCode = code;
};
for (const child of children) child.on('exit', (code) => stop(code ?? 0));
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
