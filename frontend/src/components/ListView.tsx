import { useCallback, useState } from 'react';
import { classifyFile, type FileState } from '@git-time-museum/shared';
import type { HallState } from '../museum/layout/museumState.ts';
import type { MuseumScene } from '../museum/scene/museumScene.ts';

interface ListViewProps {
  readonly scene: MuseumScene;
  readonly selected: string | null;
  readonly currentHall: string;
  readonly onSelect: (exhibitId: string) => void;
}

const STATUS = { steady: '', added: 'Added', modified: 'Changed', renamed: 'Moved' } as const;

/** The museum as text: the same halls and exhibits, without any graphics. */
export function ListView({ scene, selected, currentHall, onSelect }: ListViewProps) {
  const halls = [...scene.state.halls.values()].sort((a, b) => (a.hall.id < b.hall.id ? -1 : 1));
  return (
    <main className="list-view" aria-label="Museum as a list">
      {halls.map((state) => (
        <HallSection
          key={state.hall.id}
          scene={scene}
          state={state}
          selected={selected}
          isCurrent={state.hall.id === currentHall}
          onSelect={onSelect}
        />
      ))}
    </main>
  );
}

interface HallSectionProps {
  readonly scene: MuseumScene;
  readonly state: HallState;
  readonly selected: string | null;
  readonly isCurrent: boolean;
  readonly onSelect: (exhibitId: string) => void;
}

function HallSection({ scene, state, selected, isCurrent, onSelect }: HallSectionProps) {
  // Contents are created on demand, which keeps very large repositories fast.
  const [isOpen, setIsOpen] = useState<boolean | null>(null);
  const { hall, exhibits, archived, departed } = state;
  const { texts } = scene;
  const holdsSelection = selected !== null && scene.state.exhibits.get(selected)?.hallId === hall.id;
  // A new selection, for example from the search, opens its hall once.
  const [shownSelection, setShownSelection] = useState<string | null>(null);
  if (holdsSelection && shownSelection !== selected) {
    setShownSelection(selected);
    setIsOpen(true);
  }
  const reveal = useCallback((tile: HTMLButtonElement | null) => tile?.scrollIntoView({ block: 'nearest' }), []);
  const open = isOpen ?? (isCurrent || scene.state.exhibits.size <= 200);
  return (
    <details
      className="hall-section"
      open={open}
      onToggle={(event) => {
        setIsOpen(event.currentTarget.open);
      }}
    >
      <summary>
        <h2>{hall.id === '' ? `Atrium: ${texts.hall('')}` : texts.hall(hall.id)}</h2>
        <span>{texts.hallDetail(hall.id)}</span>
      </summary>
      {open && (
        <ul className="exhibit-grid">
          {exhibits.map((exhibit) => (
            <li key={exhibit.id}>
              <button
                type="button"
                className="exhibit-tile"
                ref={exhibit.id === selected ? reveal : undefined}
                aria-pressed={exhibit.id === selected}
                onClick={() => {
                  onSelect(exhibit.id);
                }}
              >
                <strong>{texts.exhibit(exhibit.id, exhibit.file.path)}</strong>
                <small>{classifyFile(exhibit.file.path).label}</small>
                {exhibit.status !== 'steady' && (
                  <span className={`badge badge--${exhibit.status}`}>{STATUS[exhibit.status]}</span>
                )}
              </button>
            </li>
          ))}
          {archived.map((file: FileState) => (
            <li key={file.life.id} className="exhibit-tile exhibit-tile--archived">
              <strong>{texts.exhibit(file.life.id, file.path)}</strong>
              <small>{classifyFile(file.path).label}, in the archive</small>
            </li>
          ))}
          {departed.map((exhibit) => (
            <li key={exhibit.id} className={`exhibit-tile exhibit-tile--${exhibit.hasMoved ? 'moved' : 'departed'}`}>
              <strong>{texts.exhibit(exhibit.id, exhibit.path)}</strong>
              <small>
                {exhibit.hasMoved ? 'Moved to another hall by' : 'Removed by'} the selected commit
              </small>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
