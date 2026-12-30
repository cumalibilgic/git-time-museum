import { useMemo, useState } from 'react';
import type { MuseumModel } from '../data/museumModel.ts';
import { formatDate, shortId } from '../timeline/format.ts';
import { Dialog } from './Dialog.tsx';

const MAX_RESULTS = 100;

interface CommitPickerProps {
  readonly model: MuseumModel;
  readonly index: number;
  readonly onClose: () => void;
  readonly onSelect: (index: number) => void;
}

export function CommitPicker({ model, index, onClose, onSelect }: CommitPickerProps) {
  const [query, setQuery] = useState('');
  const matches = useMemo(() => {
    const text = query.trim().toLowerCase();
    return model.history.commits
      .map((commit, position) => ({ commit, position }))
      .filter(
        ({ commit }) =>
          text === '' ||
          commit.id.startsWith(text) ||
          commit.subject.toLowerCase().includes(text) ||
          formatDate(commit.committedAt).toLowerCase().includes(text),
      )
      .reverse();
  }, [model, query]);

  return (
    <Dialog title="Find a commit" onClose={onClose}>
      <label className="field">
        <span>Message, commit id or date</span>
        <input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
      </label>
      <p className="hint" role="status">
        {matches.length > MAX_RESULTS
          ? `Showing the latest ${MAX_RESULTS} of ${matches.length} commits. Type to narrow the list.`
          : `${matches.length} commits`}
      </p>
      <ul className="commit-list">
        {matches.slice(0, MAX_RESULTS).map(({ commit, position }) => (
          <li key={commit.id}>
            <button
              type="button"
              className="choice"
              aria-current={position === index}
              onClick={() => {
                onSelect(position);
              }}
            >
              <strong>{commit.subject}</strong>
              <small>
                {shortId(commit.id)} · {formatDate(commit.committedAt)}
                {model.majorCommits.has(position) && ' · Large change'}
                {commit.parents.length > 1 && ' · Merge'}
              </small>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
