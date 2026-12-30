import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Timeline } from '@git-time-museum/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DirectoryPolicy } from '../src/security/directoryPolicy.ts';
import { LocalHistoryService } from '../src/services/localHistory.ts';
import { createSandbox, TestRepository } from './testRepository.ts';

const sandbox = createSandbox();
const allowed = join(sandbox.path, 'allowed');
const text = Array.from({ length: 30 }, (_, i) => `line ${i}`).join('\n');

let service: LocalHistoryService;

beforeAll(async () => {
  mkdirSync(allowed);
  service = new LocalHistoryService(await DirectoryPolicy.create([allowed]));
});
afterAll(sandbox.dispose);

describe('reading a real repository', () => {
  let repository: TestRepository;

  beforeAll(() => {
    repository = new TestRepository(join(allowed, 'project'));
    repository.write('README.md', 'hello\n').write('src/a.ts', text).commit('first');
    repository
      .write('src/a.ts', `${text}\nmore\n`)
      .write('data/ünï côde.json', '{}\n')
      .write('logo.png', Buffer.from([0, 1, 2, 0, 255]))
      .commit('second <script>alert(1)</script>', '2020-01-01T00:00:00Z');
    repository.git('switch', '--quiet', '-c', 'feature');
    repository.write('src/feature.ts', 'one\n').commit('feature one');
    repository.write('src/feature.ts', 'one\ntwo\n').commit('feature two');
    repository.git('switch', '--quiet', 'main');
    repository.rename('src/a.ts', 'lib/core.ts').commit('rename');
    repository.merge('feature', 'merge feature');
    repository.remove('README.md').commit('delete');
    repository.commit('empty');
  });

  it('lists mainline commits in parent order, even with misleading dates', async () => {
    const history = await service.open(repository.path);
    expect(history.commits.map((commit) => commit.subject)).toEqual([
      'first',
      'second <script>alert(1)</script>',
      'rename',
      'merge feature',
      'delete',
      'empty',
    ]);
    const dates = history.commits.map((commit) => Date.parse(commit.committedAt));
    expect(dates[1]).toBeLessThan(dates[0] ?? 0);
    expect(history).toMatchObject({
      name: 'project',
      branch: 'main',
      baseline: null,
      hasOlderCommits: false,
      limitations: [],
    });
    expect([...history.branches].sort()).toEqual(['feature', 'main']);
  });

  it('extracts additions, modifications, deletions and renames', async () => {
    const { commits } = await service.open(repository.path);
    expect(commits[0]?.changes).toEqual([
      { kind: 'add', path: 'README.md', additions: 1, deletions: 0 },
      { kind: 'add', path: 'src/a.ts', additions: 30, deletions: 0 },
    ]);
    expect(commits[1]?.changes).toEqual([
      { kind: 'add', path: 'data/ünï côde.json', additions: 1, deletions: 0 },
      { kind: 'add', path: 'logo.png' },
      { kind: 'modify', path: 'src/a.ts', additions: 2, deletions: 1 },
    ]);
    expect(commits[2]?.changes).toEqual([
      { kind: 'rename', path: 'lib/core.ts', previousPath: 'src/a.ts', additions: 0, deletions: 0 },
    ]);
    expect(commits[4]?.changes[0]).toMatchObject({ kind: 'delete', path: 'README.md' });
    expect(commits[5]?.changes).toEqual([]);
  });

  it('shows a merge as the combined change against its first parent', async () => {
    const { commits } = await service.open(repository.path);
    const merge = commits[3];
    expect(merge?.parents).toHaveLength(2);
    expect(merge?.parents[0]).toBe(commits[2]?.id);
    expect(merge?.changes).toEqual([
      { kind: 'add', path: 'src/feature.ts', additions: 2, deletions: 0 },
    ]);
  });

  it('produces the same trees as git for every commit', async () => {
    const history = await service.open(repository.path);
    const timeline = new Timeline(history);
    history.commits.forEach((commit, index) => {
      const expected = repository
        .git('ls-tree', '-r', '-z', '--name-only', commit.id)
        .split('\0')
        .filter(Boolean);
      expect([...timeline.snapshot(index).files.keys()].sort()).toEqual(expected.sort());
    });
  });

  it('loads other branches and rejects unknown ones', async () => {
    const history = await service.open(repository.path, { branch: 'feature' });
    expect(history.commits.at(-1)?.subject).toBe('feature two');
    for (const branch of ['missing', '--output=x', 'main~1']) {
      await expect(service.open(repository.path, { branch })).rejects.toMatchObject({
        code: 'BRANCH_NOT_FOUND',
      });
    }
  });

  it('explains a limited history window and keeps older files', async () => {
    const history = await service.open(repository.path, { maxCommits: 2 });
    expect(history.commits.map((commit) => commit.subject)).toEqual(['delete', 'empty']);
    expect(history.hasOlderCommits).toBe(true);
    expect(history.limitations[0]?.code).toBe('history-window');
    expect(history.baseline?.files).toContain('README.md');
    expect(new Timeline(history).snapshot(0).files.has('lib/core.ts')).toBe(true);
  });

  it('does not present old files of a shallow clone as new', async () => {
    const clone = join(allowed, 'shallow');
    repository.git(
      'clone',
      '--quiet',
      '--depth=2',
      new URL(`file:///${repository.path.replaceAll('\\', '/').replace(/^\//, '')}`).href,
      clone,
    );
    const history = await service.open(clone);
    expect(history.limitations.map((limitation) => limitation.code)).toEqual(['shallow-clone']);
    expect(history.commits[0]).toMatchObject({ changes: [], detail: 'unknown' });
    expect(new Timeline(history).snapshot(0).files.get('lib/core.ts')?.firstSeen).toBeNull();
  });

  it('discovers repositories below the allowed directory', async () => {
    const names = (await service.list()).map((entry) => entry.name);
    expect(names).toContain('project');
  });

  it('never runs programs configured by the repository', async () => {
    const hostile = new TestRepository(join(allowed, 'hostile'));
    hostile.write('a.txt', 'a\n').write('.gitattributes', '*.txt diff=evil\n').commit('one');
    const marker = join(sandbox.path, 'executed');
    const command = `echo pwned > '${marker.replaceAll('\\', '/')}'`;
    hostile.git('config', 'diff.external', command);
    hostile.git('config', 'diff.evil.textconv', command);
    hostile.git('config', 'diff.evil.command', command);
    hostile.git('config', 'core.fsmonitor', command);
    hostile.git('config', 'core.pager', command);
    const history = await service.open(hostile.path);
    expect(history.commits).toHaveLength(1);
    const { existsSync } = await import('node:fs');
    expect(existsSync(marker)).toBe(false);
  });
});

describe('invalid and forbidden repositories', () => {
  it('rejects folders that are not repositories', async () => {
    const plain = join(allowed, 'plain');
    mkdirSync(plain);
    // Stops Git from finding a repository in a parent of the temp directory.
    writeFileSync(join(plain, '.git'), 'gitdir: ./nowhere\n');
    await expect(service.open(plain)).rejects.toMatchObject({ code: 'NOT_A_REPOSITORY' });
  });

  it('rejects repositories without commits', async () => {
    const empty = new TestRepository(join(allowed, 'empty'));
    await expect(service.open(empty.path)).rejects.toMatchObject({ code: 'EMPTY_REPOSITORY' });
  });

  it('rejects missing, relative and outside paths', async () => {
    const outside = new TestRepository(join(sandbox.path, 'outside'));
    outside.write('secret.txt', 'x').commit('secret');
    const cases: [string, string][] = [
      [outside.path, 'DIRECTORY_NOT_ALLOWED'],
      [join(allowed, '..', 'outside'), 'DIRECTORY_NOT_ALLOWED'],
      [`${allowed}-sibling`, 'DIRECTORY_NOT_ALLOWED'],
      [join(allowed, 'missing'), 'PATH_NOT_FOUND'],
      ['relative/path', 'INVALID_PATH'],
      [`${allowed}\0`, 'INVALID_PATH'],
    ];
    for (const [path, code] of cases) {
      await expect(service.open(path), path).rejects.toMatchObject({ code });
    }
  });

  it('rejects links and .git files that lead outside', async () => {
    const outside = join(sandbox.path, 'outside');
    const link = join(allowed, 'link');
    symlinkSync(outside, link, 'junction');
    await expect(service.open(link)).rejects.toMatchObject({ code: 'DIRECTORY_NOT_ALLOWED' });

    const pointer = join(allowed, 'pointer');
    mkdirSync(pointer);
    writeFileSync(join(pointer, '.git'), `gitdir: ${join(outside, '.git')}\n`);
    await expect(service.open(pointer)).rejects.toMatchObject({ code: 'DIRECTORY_NOT_ALLOWED' });
  });

  it('rejects object stores borrowed from outside', async () => {
    const borrower = new TestRepository(join(allowed, 'borrower'));
    writeFileSync(
      join(borrower.path, '.git', 'objects', 'info', 'alternates'),
      `${join(sandbox.path, 'outside', '.git', 'objects')}\n`,
    );
    await expect(service.open(borrower.path)).rejects.toMatchObject({
      code: 'DIRECTORY_NOT_ALLOWED',
    });
  });

  it('denies everything until a directory is allowed', async () => {
    const locked = new LocalHistoryService(await DirectoryPolicy.create([]));
    await expect(locked.open(allowed)).rejects.toMatchObject({ code: 'NO_ALLOWED_DIRECTORY' });
  });
});
