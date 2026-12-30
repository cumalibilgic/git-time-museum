import type { CommitRecord, FileChange } from '@git-time-museum/shared';

/** Fields are NUL separated: neither messages nor paths can contain that byte. */
const FIELDS = ['%H', '%P', '%an', '%aI', '%cI', '%s'] as const;

export const LOG_ARGUMENTS: readonly string[] = [
  'log',
  '--first-parent',
  '--diff-merges=first-parent',
  '--find-renames',
  '--no-ext-diff',
  '--no-textconv',
  '--no-relative',
  '--no-color',
  '--no-abbrev',
  '--raw',
  '--numstat',
  '-z',
  `--format=${FIELDS.join('%x00')}`,
];

const RAW_ENTRY = /^\n?:(\d{6}) (\d{6}) [0-9a-f]+ [0-9a-f]+ ([A-Z])\d*$/;
const NUMSTAT_ENTRY = /^\n?(\d+|-)\t(\d+|-)\t([\s\S]*)$/;
const COMMIT_ID = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;
const SUBMODULE = '160000';

export interface ParsedLog {
  /** In the order Git printed them: newest first. */
  readonly commits: CommitRecord[];
  readonly submoduleChanges: number;
}

type Draft = { -readonly [Key in keyof FileChange]: FileChange[Key] };

function toChange(
  oldMode: string,
  newMode: string,
  status: string,
  path: string,
  target: string,
): Draft | null {
  // Submodules are pointers to other repositories, not files of this one.
  if (oldMode === SUBMODULE && newMode === SUBMODULE) return null;
  if (oldMode === SUBMODULE) return status === 'D' ? null : { kind: 'add', path: target };
  if (newMode === SUBMODULE) return status === 'A' ? null : { kind: 'delete', path };
  switch (status) {
    case 'A':
    case 'C':
      return { kind: 'add', path: target };
    case 'D':
      return { kind: 'delete', path };
    case 'R':
      return { kind: 'rename', path: target, previousPath: path };
    case 'M':
    case 'T':
      return { kind: 'modify', path };
    default:
      throw new Error(`Unexpected change status "${status}" in git output`);
  }
}

export function parseLog(output: string): ParsedLog {
  const tokens = output.split('\0');
  if (tokens.at(-1) === '') tokens.pop();
  let position = 0;
  const next = (): string => {
    const token = tokens[position++];
    if (token === undefined) throw new Error('Unexpected end of git output');
    return token;
  };

  const commits: CommitRecord[] = [];
  let submoduleChanges = 0;

  while (position < tokens.length) {
    const id = next();
    if (!COMMIT_ID.test(id)) throw new Error('Unexpected token in git output');
    const parents = next().split(' ').filter(Boolean);
    const authorName = next();
    const authoredAt = next();
    const committedAt = next();
    const subject = next();

    const changes: Draft[] = [];
    const byPath = new Map<string, Draft>();
    while (position < tokens.length) {
      const raw = RAW_ENTRY.exec(tokens[position] ?? '');
      if (raw) {
        position += 1;
        const status = raw[3] ?? '';
        const path = next();
        const target = status === 'R' || status === 'C' ? next() : path;
        const change = toChange(raw[1] ?? '', raw[2] ?? '', status, path, target);
        if (change) {
          changes.push(change);
          byPath.set(change.path, change);
        } else {
          submoduleChanges += 1;
        }
        continue;
      }
      const stat = NUMSTAT_ENTRY.exec(tokens[position] ?? '');
      if (!stat) break;
      position += 1;
      let path = stat[3] ?? '';
      if (path === '') {
        next();
        path = next();
      }
      const change = byPath.get(path);
      if (change && stat[1] !== '-' && stat[2] !== '-') {
        change.additions = Number(stat[1]);
        change.deletions = Number(stat[2]);
      }
    }
    commits.push({
      id,
      parents,
      subject,
      authorName,
      authoredAt,
      committedAt,
      changes,
      detail: 'complete',
    });
  }
  return { commits, submoduleChanges };
}

/** Parses `git ls-tree -r -z`, skipping submodule entries. */
export function parseTree(output: string): string[] {
  const files: string[] = [];
  for (const entry of output.split('\0')) {
    if (entry === '') continue;
    const tab = entry.indexOf('\t');
    if (!entry.startsWith(SUBMODULE)) files.push(entry.slice(tab + 1));
  }
  return files;
}
