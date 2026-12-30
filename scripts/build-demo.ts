/**
 * Writes the demo scenario to a temporary Git repository, reads it back with the
 * same analyser that serves local repositories and stores the result. Dates,
 * authors and contents are fixed, so the commit ids never change.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RepositoryHistory } from '@git-time-museum/shared';
import { gitEnvironment } from '../backend/src/git/runGit.ts';
import { DirectoryPolicy } from '../backend/src/security/directoryPolicy.ts';
import { LocalHistoryService } from '../backend/src/services/localHistory.ts';
import {
  DEMO_INTERVAL_DAYS,
  DEMO_NAME,
  DEMO_START,
  DEMO_STEPS,
  type DemoAuthor,
} from '../demo/scenario.ts';

export const DEMO_FILE = fileURLToPath(new URL(`../demo/${DEMO_NAME}.json`, import.meta.url));

function contentOf(origin: string, revision: number): string {
  let seed = 0;
  for (const character of origin) seed = (seed * 31 + character.charCodeAt(0)) >>> 0;
  const lines = Array.from({ length: 24 + (seed % 90) }, (_, i) => `${origin} entry ${i}`);
  for (let i = 0; i < revision * 4; i += 1) {
    lines[(seed + i * 7) % lines.length] = `${origin} revised ${revision}.${i}`;
  }
  return `Ocean Research Platform sample file\n${lines.join('\n')}\n`;
}

export async function buildDemo(): Promise<RepositoryHistory> {
  const sandbox = realpathSync.native(mkdtempSync(join(tmpdir(), 'git-time-museum-demo-')));
  try {
    const root = join(sandbox, DEMO_NAME);
    mkdirSync(root);
    let time = DEMO_START;
    let author: DemoAuthor = 'Marina Demo';
    const git = (...args: string[]): void => {
      const identity = {
        name: author,
        email: `${author.split(' ')[0]?.toLowerCase()}@example.invalid`,
        date: new Date(time).toISOString(),
      };
      execFileSync('git', ['-c', 'core.autocrlf=false', '-c', 'commit.gpgSign=false', ...args], {
        cwd: root,
        stdio: ['ignore', 'ignore', 'inherit'],
        env: {
          ...gitEnvironment(),
          GIT_CONFIG_GLOBAL: join(sandbox, 'no-global-config'),
          GIT_CONFIG_NOSYSTEM: '1',
          GIT_AUTHOR_NAME: identity.name,
          GIT_AUTHOR_EMAIL: identity.email,
          GIT_AUTHOR_DATE: identity.date,
          GIT_COMMITTER_NAME: identity.name,
          GIT_COMMITTER_EMAIL: identity.email,
          GIT_COMMITTER_DATE: identity.date,
        },
      });
    };

    // Moved files keep the content of their original path.
    const files = new Map<string, { origin: string; revision: number }>();
    const write = (path: string): void => {
      const file = files.get(path);
      if (!file) throw new Error(`The demo scenario uses an unknown file: ${path}`);
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), contentOf(file.origin, file.revision));
    };

    git('init', '--quiet', '--initial-branch=main', '--object-format=sha1');
    const branches = new Set(['main']);
    const branchFiles = new Map<string, Map<string, { origin: string; revision: number }>>();
    let branch = 'main';
    for (const step of DEMO_STEPS) {
      if (step.kind === 'branch') {
        branchFiles.set(branch, structuredClone(files));
        if (branches.has(step.name)) {
          git('switch', '--quiet', step.name);
          const known = branchFiles.get(step.name) ?? new Map();
          files.clear();
          for (const [path, file] of known) files.set(path, file);
        } else {
          git('switch', '--quiet', '-c', step.name);
          branches.add(step.name);
        }
        branch = step.name;
        continue;
      }
      author = step.author;
      time += DEMO_INTERVAL_DAYS * 86_400_000;
      if (step.kind === 'merge') {
        git('merge', '--quiet', '--no-ff', '-m', step.message, step.name);
        for (const [path, file] of branchFiles.get(step.name) ?? []) {
          const current = files.get(path);
          if (!current || current.revision < file.revision) files.set(path, structuredClone(file));
        }
        continue;
      }
      for (const [from, to] of step.move ?? []) {
        const file = files.get(from);
        if (!file) throw new Error(`The demo scenario moves an unknown file: ${from}`);
        mkdirSync(dirname(join(root, to)), { recursive: true });
        renameSync(join(root, from), join(root, to));
        files.delete(from);
        files.set(to, file);
      }
      for (const path of step.remove ?? []) {
        rmSync(join(root, path));
        files.delete(path);
      }
      for (const path of step.add ?? []) {
        files.set(path, { origin: path, revision: 0 });
        write(path);
      }
      for (const path of step.edit ?? []) {
        const file = files.get(path);
        if (file) file.revision += 1;
        write(path);
      }
      git('add', '--all');
      git('commit', '--quiet', '-m', step.message);
    }

    const service = new LocalHistoryService(await DirectoryPolicy.create([root]));
    const history = await service.open(root);
    return {
      ...history,
      name: DEMO_NAME,
      source: { kind: 'demo', location: 'Bundled sample repository' },
      // Only the mainline ships with the application.
      branches: [history.branch],
      provenance: [
        {
          data: 'Commits, merges and file changes',
          origin: 'Fictional project recorded in a real Git repository and bundled with the app',
        },
      ],
    };
  } finally {
    rmSync(sandbox, { recursive: true, force: true, maxRetries: 5 });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  const history = await buildDemo();
  writeFileSync(DEMO_FILE, `${JSON.stringify(history, null, 1)}\n`);
  console.log(`Wrote ${history.commits.length} commits to ${DEMO_FILE}`);
}
