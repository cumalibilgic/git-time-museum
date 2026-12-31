import { natureOf, type ChangeKind, type CommitRecord } from '@git-time-museum/shared';
import type { MuseumModel } from '../data/museumModel.ts';
import { describeFacts } from '../museum/tour/tourScript.ts';
import { formatDate } from '../timeline/format.ts';

interface CommitCardProps {
  readonly model: MuseumModel;
  readonly index: number;
  readonly eyebrow?: string | undefined;
  readonly facts?: readonly string[] | undefined;
  readonly privateNames: boolean;
}

const LARGE = {
  added: 'Large addition',
  modified: 'Large edit',
  renamed: 'Large move',
  deleted: 'Large removal',
  mixed: 'Large change',
} as const;

/** Facts of the selected commit, counted from its recorded diff. */
export function CommitCard({ model, index, eyebrow, facts, privateNames }: CommitCardProps) {
  const commit = model.history.commits[index];
  if (!commit) return null;
  const isMerge = commit.parents.length > 1;
  const label =
    eyebrow ?? (model.majorCommits.has(index) ? LARGE[natureOf(commit)] : isMerge ? 'Merge' : 'Commit');
  const lines = facts ?? describeFacts(model.timeline, index);
  return (
    <article className="commit-card" key={`${index}-${label}`}>
      <p className="commit-card__eyebrow">{label}</p>
      <h2>{privateNames ? `Commit ${index + 1}` : commit.subject}</h2>
      <p className="commit-card__meta">
        {formatDate(commit.committedAt)}
        {!privateNames && ` · ${commit.authorName}`}
      </p>
      <ChangeMix commit={commit} />
      <ul>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
        {lines.length === 0 && (
          <li>{commit.detail === 'unknown' ? 'File changes are not available' : 'No file changes'}</li>
        )}
      </ul>
    </article>
  );
}

const MIX: readonly (readonly [ChangeKind, string])[] = [
  ['add', 'added'],
  ['modify', 'modified'],
  ['rename', 'renamed'],
  ['delete', 'departed'],
];

/** Shares of new, edited, moved and removed files. The list below names them. */
function ChangeMix({ commit }: { readonly commit: CommitRecord }) {
  if (commit.changes.length === 0) return null;
  return (
    <p className="change-mix" aria-hidden="true">
      {MIX.map(([kind, colour]) => {
        const count = commit.changes.filter((change) => change.kind === kind).length;
        return count > 0 && <i key={kind} style={{ flexGrow: count, background: `var(--${colour})` }} />;
      })}
    </p>
  );
}
