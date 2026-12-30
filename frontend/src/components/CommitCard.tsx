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

/** Facts of the selected commit, counted from its recorded diff. */
export function CommitCard({ model, index, eyebrow, facts, privateNames }: CommitCardProps) {
  const commit = model.history.commits[index];
  if (!commit) return null;
  const isMerge = commit.parents.length > 1;
  const label =
    eyebrow ?? (model.majorCommits.has(index) ? 'Large change' : isMerge ? 'Merge' : 'Commit');
  const lines = facts ?? describeFacts(model.timeline, index);
  return (
    <article className="commit-card" key={`${index}-${label}`}>
      <p className="commit-card__eyebrow">{label}</p>
      <h2>{privateNames ? `Commit ${index + 1}` : commit.subject}</h2>
      <p className="commit-card__meta">
        {formatDate(commit.committedAt)}
        {!privateNames && ` · ${commit.authorName}`}
      </p>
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
