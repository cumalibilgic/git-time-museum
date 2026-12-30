import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { gitEnvironment } from '../src/git/runGit.ts';

/** Creates an isolated directory below the system temp folder. */
export function createSandbox(): { path: string; dispose: () => void } {
  const path = realpathSync.native(mkdtempSync(join(tmpdir(), 'git-time-museum-test-')));
  return {
    path,
    dispose: () => {
      rmSync(path, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}

/** A real Git repository that ignores the configuration of the machine. */
export class TestRepository {
  readonly path: string;
  #clock = Date.UTC(2024, 0, 1);

  constructor(path: string) {
    this.path = path;
    mkdirSync(path, { recursive: true });
    this.git('init', '--quiet', '--initial-branch=main');
  }

  git(...args: string[]): string {
    const date = new Date(this.#clock).toISOString();
    return execFileSync('git', ['-c', 'core.autocrlf=false', '-c', 'merge.directoryRenames=false', ...args], {
      cwd: this.path,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...gitEnvironment(),
        GIT_CONFIG_GLOBAL: join(this.path, '.git', 'no-global-config'),
        GIT_CONFIG_NOSYSTEM: '1',
        GIT_AUTHOR_NAME: 'Test Author',
        GIT_AUTHOR_EMAIL: 'author@example.invalid',
        GIT_COMMITTER_NAME: 'Test Author',
        GIT_COMMITTER_EMAIL: 'author@example.invalid',
        GIT_AUTHOR_DATE: date,
        GIT_COMMITTER_DATE: date,
      },
    }).trim();
  }

  write(path: string, content: string | Buffer): this {
    const target = join(this.path, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
    return this;
  }

  remove(path: string): this {
    rmSync(join(this.path, path));
    return this;
  }

  rename(from: string, to: string): this {
    mkdirSync(dirname(join(this.path, to)), { recursive: true });
    renameSync(join(this.path, from), join(this.path, to));
    return this;
  }

  /** Commits everything. Pass `at` to simulate a wrong clock. */
  commit(message: string, at?: string): string {
    this.#clock = at ? Date.parse(at) : this.#clock + 86_400_000;
    this.git('add', '--all');
    this.git('commit', '--quiet', '--allow-empty', '-m', message);
    return this.git('rev-parse', 'HEAD');
  }

  merge(branch: string, message: string): string {
    this.#clock += 86_400_000;
    this.git('merge', '--quiet', '--no-ff', '-m', message, branch);
    return this.git('rev-parse', 'HEAD');
  }
}
