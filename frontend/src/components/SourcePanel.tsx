import type { RepositoryHistory } from '@git-time-museum/shared';
import { MUSEUM_LIMITS } from '../museum/layout/dimensions.ts';
import type { MuseumScene } from '../museum/scene/museumScene.ts';

interface SourcePanelProps {
  readonly history: RepositoryHistory;
  readonly scene: MuseumScene;
  readonly privateNames: boolean;
  readonly onLoadOlder?: (() => void) | undefined;
}

const SOURCES = { demo: 'Bundled demo', local: 'Local Git repository', github: 'GitHub API' };

/** Says where the data comes from and what is missing. */
export function SourcePanel({ history, scene, privateNames, onLoadOlder }: SourcePanelProps) {
  const archived = [...scene.state.halls.values()].reduce((sum, hall) => sum + hall.archived.length, 0);
  const limits = history.limitations.map((limitation) => limitation.message);
  if (archived > 0) {
    limits.push(
      `A hall shows up to ${MUSEUM_LIMITS.maxExhibitsPerHall} exhibits. ${archived.toLocaleString('en')} more files are in archive cabinets and in the list view.`,
    );
  }
  if (scene.plan.mergedFolders > 0) {
    limits.push(
      `The museum has at most ${MUSEUM_LIMITS.maxHalls} halls. ${scene.plan.mergedFolders.toLocaleString('en')} deeper folders are shown inside their parent hall.`,
    );
  }
  return (
    <div className="sources">
      <h3>Source</h3>
      <p>
        <strong>{SOURCES[history.source.kind]}</strong>
        <br />
        <span className="details__path">{privateNames ? 'Hidden' : history.source.location}</span>
      </p>
      <h3>Where the data comes from</h3>
      <dl>
        {history.provenance.map(({ data, origin }) => (
          <div key={data}>
            <dt>{data}</dt>
            <dd>{origin}</dd>
          </div>
        ))}
        <div>
          <dt>Commit order</dt>
          <dd>
            First parents of the selected branch. A merge shows everything it brought into the
            branch. Dates never change the order.
          </dd>
        </div>
      </dl>
      <h3>Limits</h3>
      {limits.length === 0 ? (
        <p>Nothing is left out: the complete mainline history is loaded.</p>
      ) : (
        <ul className="limits">
          {limits.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
      {onLoadOlder && (
        <button type="button" className="button" onClick={onLoadOlder}>
          Load Older Commits
        </button>
      )}
      <h3>Ornaments</h3>
      <p className="hint">
        Screens, pictures and books are symbols for a file type. They never show file contents.
      </p>
    </div>
  );
}
