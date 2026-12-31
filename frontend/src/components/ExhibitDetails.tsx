import { useState } from 'react';
import {
  classifyFile,
  fileEvents,
  folderOf,
  standingAt,
  type FileEvent,
  type FileLife,
} from '@git-time-museum/shared';
import type { MuseumModel } from '../data/museumModel.ts';
import type { Exhibit } from '../museum/layout/museumState.ts';
import type { MuseumTexts } from '../museum/scene/museumScene.ts';
import { EVENT_LABELS } from '../timeline/events.ts';
import { formatDate, plural } from '../timeline/format.ts';

interface ExhibitDetailsProps {
  readonly model: MuseumModel;
  readonly index: number;
  readonly life: FileLife;
  /** Missing while the file is in the archive, removed or not created yet. */
  readonly exhibit: Exhibit | undefined;
  readonly texts: MuseumTexts;
  readonly privateNames: boolean;
  readonly onFocus?: (() => void) | undefined;
  readonly onSelectCommit: (index: number) => void;
  /** Goes to a commit at which the file exists. */
  readonly onVisit: () => void;
}

const STATUS = {
  steady: null,
  added: 'Added by the selected commit',
  modified: 'Changed by the selected commit',
  renamed: 'Moved here by the selected commit',
} as const;

const SHOWN_EVENTS = 6;

export function ExhibitDetails({
  model,
  index,
  life,
  exhibit,
  texts,
  privateNames,
  onFocus,
  onSelectCommit,
  onVisit,
}: ExhibitDetailsProps) {
  const { presence, span } = standingAt(life, index);
  const status = exhibit ? STATUS[exhibit.status] : null;
  const events = fileEvents(life);
  const known = events.filter((event) => event.index <= index).length;
  return (
    <div className="details">
      <p className="details__kind">{classifyFile(span.path).label}</p>
      <h3 className="details__name">{texts.exhibit(life.id, span.path)}</h3>
      {status && exhibit && <p className={`badge badge--${exhibit.status}`}>{status}</p>}
      {presence === 'removed' && (
        <p className="badge badge--removed">
          {span.to === index ? 'Removed by the selected commit' : `Removed in commit ${span.to + 1}`}
        </p>
      )}
      {presence === 'future' && (
        <p className="badge">Does not exist yet. First seen in commit {span.from + 1}</p>
      )}
      <dl>
        <dt>{presence === 'removed' ? 'Last path' : 'Path'}</dt>
        <dd className="details__path">{privateNames ? 'Hidden' : span.path}</dd>
        <dt>{presence === 'removed' ? 'Last hall' : 'Hall'}</dt>
        <dd>
          {texts.hall(model.plan.hallFor(folderOf(span.path)))}
          {presence === 'present' && !exhibit && ' (in the archive, the hall is full)'}
        </dd>
        <dt>Changes so far</dt>
        <dd>
          {plural(known, 'commit')}
          {life.bornAt === null && ' in the loaded history. Older ones are not known.'}
        </dd>
      </dl>
      {presence !== 'present' && (
        <button type="button" className="button button--primary" onClick={onVisit}>
          {presence === 'removed' ? 'Visit before the removal' : 'Visit its first commit'}
        </button>
      )}
      {exhibit && onFocus && (
        <button type="button" className="button" onClick={onFocus}>
          Focus Exhibit
        </button>
      )}
      <h3>File history</h3>
      <FileHistory key={life.id} model={model} index={index} events={events} privateNames={privateNames} onSelect={onSelectCommit} />
    </div>
  );
}

interface FileHistoryProps {
  readonly model: MuseumModel;
  readonly index: number;
  readonly events: readonly FileEvent[];
  readonly privateNames: boolean;
  readonly onSelect: (index: number) => void;
}

/** Every loaded commit that touched the file, newest first. */
function FileHistory({ model, index, events, privateNames, onSelect }: FileHistoryProps) {
  const [showsAll, setShowsAll] = useState(false);
  if (events.length === 0) return <p className="hint">No loaded commit touched this file.</p>;
  const newest = [...events].reverse();
  const shown = showsAll ? newest : newest.slice(0, SHOWN_EVENTS);
  // The first change stays visible, because it tells where the file comes from.
  const first = newest.at(-1);
  if (first && !shown.includes(first)) shown.push(first);
  const hidden = newest.length - shown.length;
  return (
    <>
      <ol className="file-history">
        {shown.map((event) => {
          const commit = model.history.commits[event.index];
          if (!commit) return null;
          return (
            <li key={event.index} className={event.index > index ? 'file-history__later' : undefined}>
              <button
                type="button"
                className={`file-event file-event--${event.kind}`}
                aria-current={event.index === index ? 'step' : undefined}
                onClick={() => {
                  onSelect(event.index);
                }}
              >
                <strong>{EVENT_LABELS[event.kind]}</strong>
                <time dateTime={commit.committedAt}>{formatDate(commit.committedAt)}</time>
                <span>{privateNames ? `Commit ${event.index + 1}` : commit.subject}</span>
                {event.previousPath !== undefined && !privateNames && <small>from {event.previousPath}</small>}
              </button>
            </li>
          );
        })}
      </ol>
      {hidden > 0 && (
        <button type="button" className="link" onClick={() => { setShowsAll(true); }}>
          Show {plural(hidden, 'more change')}
        </button>
      )}
    </>
  );
}
