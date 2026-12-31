import { natureOf, type CommitNature, type CommitRecord, type FileEvent } from '@git-time-museum/shared';
import { plural } from './format.ts';

const NATURE_LABELS: Readonly<Record<CommitNature, string>> = {
  added: 'mostly new files',
  modified: 'mostly edited files',
  renamed: 'mostly moved files',
  deleted: 'mostly removed files',
  mixed: 'mixed changes',
};

/** One line about the size and the character of a commit, from its recorded diff. */
export function describeSize(commit: CommitRecord): string {
  if (commit.detail === 'unknown') return 'File changes are not available';
  const { length } = commit.changes;
  if (length === 0) return 'No file changes';
  const files = `${plural(length, 'file')} changed`;
  return length < 3 || commit.detail !== 'complete' ? files : `${files}, ${NATURE_LABELS[natureOf(commit)]}`;
}

export const EVENT_LABELS: Readonly<Record<FileEvent['kind'], string>> = {
  added: 'Added',
  modified: 'Changed',
  renamed: 'Moved',
  deleted: 'Removed',
};

/** The nearest large commit before (-1) or after (1) the selected one. */
export function nextMajor(major: ReadonlySet<number>, index: number, direction: -1 | 1): number | null {
  const candidates = [...major].filter((other) => (other - index) * direction > 0);
  if (candidates.length === 0) return null;
  return direction > 0 ? Math.min(...candidates) : Math.max(...candidates);
}
