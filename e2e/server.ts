/** Prepares test repositories and serves both production builds. */
import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TestRepository } from '../backend/tests/testRepository.ts';
import { E2E, SANDBOX } from './environment.ts';

const root = fileURLToPath(new URL('..', import.meta.url));

rmSync(E2E.sandbox, { recursive: true, force: true, maxRetries: 5 });
const lighthouse = new TestRepository(SANDBOX.repository);
lighthouse.write('README.md', '# Lighthouse\n').write('src/lamp.ts', 'export const lamp = 1;\n');
lighthouse.commit('Start the lighthouse');
lighthouse.write('src/beam.ts', 'export const beam = 2;\n').write('docs/guide.md', 'A guide\n');
lighthouse.commit('Add the beam');
lighthouse.rename('src/lamp.ts', 'src/light/lamp.ts').remove('docs/guide.md');
lighthouse.commit('Move the lamp');
new TestRepository(SANDBOX.outside).write('secret.txt', 'private\n').commit('Private work');

const app = spawn(
  process.execPath,
  ['backend/dist/main.js', '--allow', SANDBOX.allowed, '--port', String(E2E.appPort)],
  { cwd: root, stdio: 'inherit' },
);
app.on('exit', (code) => process.exit(code ?? 1));
process.on('exit', () => app.kill());

const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
const pages = join(root, 'frontend', 'dist-pages');
const prefix = new URL(E2E.pagesUrl).pathname;
if (!existsSync(join(pages, 'index.html'))) throw new Error('Run "npm run build:pages" first.');

createServer((request, response) => {
  const { pathname } = new URL(request.url ?? '/', E2E.pagesUrl);
  const file = normalize(join(pages, pathname.slice(prefix.length) || 'index.html'));
  const isValid = pathname.startsWith(prefix) && file.startsWith(pages + sep);
  (isValid ? readFile(file) : Promise.reject(new Error('Not found'))).then(
    (content) => {
      response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
      response.end(content);
    },
    () => {
      response.writeHead(404).end();
    },
  );
}).listen(E2E.pagesPort, '127.0.0.1');
