import { describe, expect, it } from 'vitest';
import {
  buildFolderTree,
  clampCommitLimit,
  classifyFile,
  folderChain,
  completeGitHubUrl,
  parseGitHubUrl,
  walkMainline,
} from '../src/index.ts';

describe('classifyFile', () => {
  it.each([
    ['src/app.ts', 'script', 'TypeScript'],
    ['model/train.py', 'python', 'Python'],
    ['README.md', 'document', 'Markdown'],
    ['LICENSE', 'document', 'License'],
    ['assets/logo.svg', 'image', 'SVG image'],
    ['config/app.yaml', 'config', 'YAML'],
    ['Dockerfile', 'config', 'Dockerfile'],
    ['src/app.test.ts', 'test', 'TypeScript test'],
    ['tests/test_api.py', 'test', 'Python test'],
    ['tests/fixtures/data.json', 'config', 'JSON'],
    ['main.rs', 'code', 'Rust'],
    ['.gitignore', 'config', 'Git configuration'],
    ['firmware.xyz', 'other', 'XYZ file'],
  ])('maps %s to %s', (path, kind, label) => {
    expect(classifyFile(path)).toEqual({ kind, label });
  });

  it('is not confused by names that exist on Object.prototype', () => {
    expect(classifyFile('constructor').kind).toBe('other');
    expect(classifyFile('a.constructor').kind).toBe('other');
    expect(classifyFile('__proto__').kind).toBe('other');
  });
});

describe('folder tree', () => {
  it('lists every ancestor from the root', () => {
    expect(folderChain('')).toEqual(['']);
    expect(folderChain('a/b/c')).toEqual(['', 'a', 'a/b', 'a/b/c']);
  });

  it('is independent of the input order', () => {
    const files = ['src/b.ts', 'README.md', 'src/lib/x.ts', 'docs/a.md', 'src/a.ts'];
    const tree = buildFolderTree(files);
    expect(tree).toEqual(buildFolderTree([...files].reverse()));
    expect(tree.files).toEqual(['README.md']);
    expect(tree.folders.map((folder) => folder.path)).toEqual(['docs', 'src']);
    expect(tree.folders[1]?.folders[0]?.files).toEqual(['src/lib/x.ts']);
  });
});

describe('walkMainline', () => {
  const nodes = [
    { id: 'merge', parents: ['b', 'side'] },
    { id: 'side', parents: ['a'] },
    { id: 'b', parents: ['a'] },
    { id: 'a', parents: [] },
  ];

  it('follows first parents only, oldest first', () => {
    const { commits, missingParent } = walkMainline(nodes, 'merge');
    expect(commits.map((commit) => commit.id)).toEqual(['a', 'b', 'merge']);
    expect(missingParent).toBeNull();
  });

  it('gives the same order for any input order', () => {
    expect(walkMainline([...nodes].reverse(), 'merge')).toEqual(walkMainline(nodes, 'merge'));
  });

  it('reports the parent that lies outside the window', () => {
    expect(walkMainline(nodes, 'merge', 2).missingParent).toBe('a');
    expect(walkMainline(nodes.slice(0, 3), 'merge').missingParent).toBe('a');
  });

  it('refuses cyclic graphs', () => {
    const cycle = [
      { id: 'x', parents: ['y'] },
      { id: 'y', parents: ['x'] },
    ];
    expect(() => walkMainline(cycle, 'x')).toThrow(/cycle/);
  });
});

describe('completeGitHubUrl', () => {
  it.each([
    'owner/name',
    ' github.com/owner/name ',
    'https://www.github.com/owner/name/tree/main/src',
    'https://github.com/owner/name/issues?q=open#top',
  ])('understands %s', (input) => {
    expect(completeGitHubUrl(input)).toBe('https://github.com/owner/name');
  });

  it.each(['https://example.com/owner/name', 'git@github.com:owner/name.git', 'name', ''])(
    'does not turn %j into a repository',
    (input) => {
      expect(parseGitHubUrl(completeGitHubUrl(input))).toBeNull();
    },
  );
});

describe('parseGitHubUrl', () => {
  it.each([
    'https://github.com/owner/repository',
    'https://github.com/owner/repository/',
    'https://github.com/owner/repository.git',
    '  https://www.github.com/owner/repository ',
  ])('accepts %s', (url) => {
    expect(parseGitHubUrl(url)).toEqual({ owner: 'owner', repository: 'repository' });
  });

  it.each([
    '',
    'owner/repository',
    'http://github.com/owner/repository',
    'https://github.com.evil.example/owner/repository',
    'https://evil.example/github.com/owner',
    'https://user:secret@github.com/owner/repository',
    'https://github.com:8443/owner/repository',
    'https://github.com/owner',
    'https://github.com/owner/repository/tree/main',
    'https://github.com/owner/..',
    'https://github.com/-owner/repository',
    'https://github.com/owner/repo%2F..',
    'https://github.com/owner/repository?x=1',
    'file:///etc/passwd',
  ])('rejects %s', (url) => {
    expect(parseGitHubUrl(url)).toBeNull();
  });
});

describe('clampCommitLimit', () => {
  it('keeps requests inside the documented range', () => {
    expect(clampCommitLimit(undefined, 100, 500)).toBe(100);
    expect(clampCommitLimit(Number.NaN, 100, 500)).toBe(100);
    expect(clampCommitLimit(9999, 100, 500)).toBe(500);
    expect(clampCommitLimit(-3, 100, 500)).toBe(1);
    expect(clampCommitLimit(42.9, 100, 500)).toBe(42);
  });
});
