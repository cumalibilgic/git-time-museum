import { useMemo, useState, type KeyboardEvent } from 'react';
import { classifyFile, folderOf, searchFiles, type FileMatch } from '@git-time-museum/shared';
import type { MuseumModel } from '../data/museumModel.ts';
import type { MuseumTexts } from '../museum/scene/museumScene.ts';
import { describeSize } from '../timeline/events.ts';
import { formatDate, plural, shortId } from '../timeline/format.ts';
import { Dialog } from './Dialog.tsx';

const MAX_RESULTS = 60;

export type SearchScope = 'files' | 'commits';

interface SearchDialogProps {
  readonly model: MuseumModel;
  readonly index: number;
  readonly texts: MuseumTexts;
  readonly scope: SearchScope;
  readonly privateNames: boolean;
  readonly onScope: (scope: SearchScope) => void;
  readonly onClose: () => void;
  readonly onSelectCommit: (index: number) => void;
  readonly onSelectFile: (id: string) => void;
}

const SCOPES: readonly (readonly [SearchScope, string])[] = [
  ['files', 'Files'],
  ['commits', 'Commits'],
];

/** Finds files and commits of the whole loaded history. */
export function SearchDialog(props: SearchDialogProps) {
  const { scope, privateNames, onScope, onClose } = props;
  const [query, setQuery] = useState('');
  const isFiles = scope === 'files';
  const hint = isFiles
    ? privateNames
      ? 'Exhibit number or file type'
      : 'File name or path, also earlier ones'
    : privateNames
      ? 'Commit number or date'
      : 'Message, commit id or date';

  return (
    <Dialog title={isFiles ? 'Find a file' : 'Find a commit'} onClose={onClose}>
      <div className="search" onKeyDown={moveThroughResults}>
        <div className="segmented segmented--wide" role="group" aria-label="Search in">
          {SCOPES.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={scope === id} onClick={() => { onScope(id); }}>
              {label}
            </button>
          ))}
        </div>
        <label className="field">
          <span>{hint}</span>
          <input
            type="search"
            data-autofocus
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
          />
        </label>
        {isFiles ? <FileResults {...props} query={query} /> : <CommitResults {...props} query={query} />}
      </div>
    </Dialog>
  );
}

/** Arrow keys move between the field and the results; Enter opens the first one. */
function moveThroughResults(event: KeyboardEvent<HTMLDivElement>): void {
  const results = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('.choice')];
  const field = event.currentTarget.querySelector<HTMLInputElement>('input');
  const position = results.indexOf(event.target as HTMLButtonElement);
  if (event.key === 'Enter' && event.target === field) {
    if (field?.value) results[0]?.click();
  } else if (event.key === 'ArrowDown') {
    results[Math.min(position + 1, results.length - 1)]?.focus();
  } else if (event.key === 'ArrowUp') {
    if (position > 0) results[position - 1]?.focus();
    else field?.focus();
  } else return;
  event.preventDefault();
}

interface ResultsProps extends SearchDialogProps {
  readonly query: string;
}

function FileResults({ model, index, texts, privateNames, query, onSelectFile }: ResultsProps) {
  const { timeline, plan, history } = model;
  const { matches, total } = useMemo(
    () =>
      searchFiles(timeline, query, index, {
        limit: MAX_RESULTS,
        ...(privateNames ? { nameOf: (life, path) => texts.exhibit(life.id, path) } : {}),
      }),
    [timeline, query, index, privateNames, texts],
  );
  const placeOf = ({ presence, span }: FileMatch): string => {
    const at = presence === 'removed' ? span.to : span.from;
    const date = formatDate(history.commits[at]?.committedAt ?? '');
    if (presence === 'removed') return `Removed in commit ${at + 1}, ${date}. Opens the commit before.`;
    if (presence === 'future') return `First seen in commit ${at + 1}, ${date}. Opens that commit.`;
    const hall = plan.hallFor(folderOf(span.path));
    return hall === plan.atriumId ? 'In the atrium' : `In the hall ${texts.hall(hall)}`;
  };

  if (query.trim() === '') {
    return (
      <p className="hint" role="status">
        Searches all {timeline.lives.length.toLocaleString('en')} files of the loaded history,
        including moved and removed ones.
      </p>
    );
  }
  return (
    <>
      <p className="hint" role="status">
        {total > matches.length
          ? `Showing the best ${matches.length} of ${total.toLocaleString('en')} files. Type more to narrow the list.`
          : total === 0
            ? 'No file of the loaded history fits.'
            : plural(total, 'file')}
      </p>
      <ul className="commit-list">
        {matches.map((match) => (
          <li key={match.life.id}>
            <button type="button" className="choice" onClick={() => { onSelectFile(match.life.id); }}>
              <strong>
                {texts.exhibit(match.life.id, match.span.path)}
                {match.presence !== 'present' && (
                  <span className={`badge badge--${match.presence}`}>
                    {match.presence === 'removed' ? 'Removed' : 'Later'}
                  </span>
                )}
              </strong>
              {!privateNames && <span className="choice__path">{match.span.path}</span>}
              {match.otherPath !== null && !privateNames && (
                <span className="choice__path">Also known as {match.otherPath}</span>
              )}
              <small>
                {classifyFile(match.span.path).label} · {placeOf(match)}
              </small>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function CommitResults({ model, index, privateNames, query, onSelectCommit }: ResultsProps) {
  const matches = useMemo(() => {
    const text = query.trim().toLowerCase();
    return model.history.commits
      .map((commit, position) => ({ commit, position }))
      .filter(({ commit, position }) => {
        if (text === '' || formatDate(commit.committedAt).toLowerCase().includes(text)) return true;
        if (privateNames) return `commit ${position + 1}`.includes(text);
        return commit.id.startsWith(text) || commit.subject.toLowerCase().includes(text);
      })
      .reverse();
  }, [model, query, privateNames]);

  return (
    <>
      <p className="hint" role="status">
        {matches.length > MAX_RESULTS
          ? `Showing the latest ${MAX_RESULTS} of ${matches.length.toLocaleString('en')} commits. Type to narrow the list.`
          : plural(matches.length, 'commit')}
      </p>
      <ul className="commit-list">
        {matches.slice(0, MAX_RESULTS).map(({ commit, position }) => (
          <li key={commit.id}>
            <button
              type="button"
              className="choice"
              aria-current={position === index}
              onClick={() => {
                onSelectCommit(position);
              }}
            >
              <strong>{privateNames ? `Commit ${position + 1}` : commit.subject}</strong>
              <small>
                {!privateNames && `${shortId(commit.id)} · `}
                {formatDate(commit.committedAt)}
                {model.majorCommits.has(position) && ` · Large change: ${describeSize(commit)}`}
                {commit.parents.length > 1 && ' · Merge'}
              </small>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
