import { classifyFile, folderOf, type FileState } from '@git-time-museum/shared';
import type { MuseumModel } from '../data/museumModel.ts';
import type { Exhibit } from '../museum/layout/museumState.ts';
import type { MuseumTexts } from '../museum/scene/museumScene.ts';
import { formatDate, shortId } from '../timeline/format.ts';

interface ExhibitDetailsProps {
  readonly model: MuseumModel;
  readonly index: number;
  readonly exhibit: Exhibit;
  readonly texts: MuseumTexts;
  readonly privateNames: boolean;
  readonly onFocus?: (() => void) | undefined;
  readonly onSelectCommit: (index: number) => void;
}

const STATUS = {
  steady: null,
  added: 'Added by the selected commit',
  modified: 'Changed by the selected commit',
  renamed: 'Moved here by the selected commit',
} as const;

export function ExhibitDetails({
  model,
  index,
  exhibit,
  texts,
  privateNames,
  onFocus,
  onSelectCommit,
}: ExhibitDetailsProps) {
  const { file } = exhibit;
  const status = STATUS[exhibit.status];
  const current = file.life.spans.findIndex(
    (span) => span.from <= index && index < span.to,
  );
  const earlier = file.life.spans.slice(0, Math.max(0, current));
  return (
    <div className="details">
      <p className="details__kind">{classifyFile(file.path).label}</p>
      <h3 className="details__name">{texts.exhibit(exhibit.id, file.path)}</h3>
      {status && <p className={`badge badge--${exhibit.status}`}>{status}</p>}
      <dl>
        <dt>Path</dt>
        <dd className="details__path">{privateNames ? 'Hidden' : file.path}</dd>
        <dt>Hall</dt>
        <dd>{texts.hall(model.plan.hallFor(folderOf(file.path)))}</dd>
        <dt>First seen</dt>
        <dd>
          <CommitReference model={model} index={file.firstSeen} privateNames={privateNames} missing="Unknown: before the loaded history" onSelect={onSelectCommit} />
        </dd>
        <dt>Last change</dt>
        <dd>
          <CommitReference model={model} index={file.lastChanged} privateNames={privateNames} missing="Unknown: not changed in the loaded history" onSelect={onSelectCommit} />
        </dd>
        <dt>Changes so far</dt>
        <dd>{describeChanges(file)}</dd>
        {earlier.length > 0 && !privateNames && (
          <>
            <dt>Earlier paths</dt>
            {earlier.map((span) => (
              <dd key={`${span.path}-${span.from}`} className="details__path">
                {span.path}
              </dd>
            ))}
          </>
        )}
      </dl>
      {onFocus && (
        <button type="button" className="button" onClick={onFocus}>
          Focus Exhibit
        </button>
      )}
    </div>
  );
}

function describeChanges(file: FileState): string {
  const count = file.changeCount.toLocaleString('en');
  const unit = file.changeCount === 1 ? 'commit' : 'commits';
  return file.firstSeen === null ? `${count} ${unit} in the loaded history` : `${count} ${unit}`;
}

interface CommitReferenceProps {
  readonly model: MuseumModel;
  readonly index: number | null;
  readonly missing: string;
  readonly privateNames: boolean;
  readonly onSelect: (index: number) => void;
}

function CommitReference({ model, index, missing, privateNames, onSelect }: CommitReferenceProps) {
  const commit = index === null ? undefined : model.history.commits[index];
  if (!commit || index === null) return <>{missing}</>;
  return (
    <button
      type="button"
      className="link"
      onClick={() => {
        onSelect(index);
      }}
    >
      <code>{shortId(commit.id)}</code> {privateNames ? '' : commit.subject}
      <small>{formatDate(commit.committedAt)}</small>
    </button>
  );
}
