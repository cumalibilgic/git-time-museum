import { useEffect, useState } from 'react';
import type { LocalRepositoryEntry, ServerStatus } from '@git-time-museum/shared';
import { fetchLocalRepositories, fetchStatus, isStaticBuild } from '../data/api.ts';
import { Dialog } from './Dialog.tsx';
import { ErrorNotice } from './ErrorNotice.tsx';
import { StaticBuildNotice } from './StaticBuildNotice.tsx';

interface OpenLocalDialogProps {
  readonly onClose: () => void;
  readonly onOpen: (path: string) => void;
}

type Listing =
  | { readonly kind: 'loading' }
  | { readonly kind: 'error'; readonly error: unknown }
  | {
      readonly kind: 'ready';
      readonly status: ServerStatus;
      readonly repositories: readonly LocalRepositoryEntry[];
    };

export function OpenLocalDialog({ onClose, onOpen }: OpenLocalDialogProps) {
  const [listing, setListing] = useState<Listing>({ kind: 'loading' });
  const [path, setPath] = useState('');

  useEffect(() => {
    if (isStaticBuild) return undefined;
    const controller = new AbortController();
    Promise.all([fetchStatus(controller.signal), fetchLocalRepositories(controller.signal)])
      .then(([status, repositories]) => {
        setListing({ kind: 'ready', status, repositories });
        setPath((current) => current || (status.startupRepository ?? ''));
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setListing({ kind: 'error', error });
      });
    return () => {
      controller.abort();
    };
  }, []);

  return (
    <Dialog title="Open Local Repository" onClose={onClose}>
      {isStaticBuild ? (
        <StaticBuildNotice feature="Opening a local repository" />
      ) : listing.kind === 'loading' ? (
        <p role="status">Looking for repositories…</p>
      ) : listing.kind === 'error' ? (
        <ErrorNotice error={listing.error} />
      ) : listing.status.allowedRoots.length === 0 ? (
        <div className="notice">
          <strong>Choose which folders the museum may read.</strong>
          <p>
            For your privacy no folder is readable by default. Stop the server and start it again
            with the folder that contains your repositories:
          </p>
          <pre>
            <code>node backend/dist/main.js --allow &quot;C:\path\to\your\code&quot;</code>
          </pre>
        </div>
      ) : (
        <form
          className="form"
          onSubmit={(event) => {
            event.preventDefault();
            if (path.trim() !== '') onOpen(path.trim());
          }}
        >
          <label className="field">
            <span>Repository path</span>
            <input
              value={path}
              onChange={(event) => {
                setPath(event.target.value);
              }}
              placeholder={listing.status.allowedRoots[0]}
              spellCheck={false}
              autoComplete="off"
              required
            />
          </label>
          {listing.repositories.length > 0 && (
            <fieldset className="choices">
              <legend>Found in your allowed folders</legend>
              <ul>
                {listing.repositories.map((repository) => (
                  <li key={repository.path}>
                    <button
                      type="button"
                      className="choice"
                      onClick={() => {
                        onOpen(repository.path);
                      }}
                    >
                      <strong>{repository.name}</strong>
                      <small>{repository.path}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </fieldset>
          )}
          <p className="hint">
            The repository is only read. Its scripts and hooks are never executed.
          </p>
          <button type="submit" className="button button--primary">
            Open Repository
          </button>
        </form>
      )}
    </Dialog>
  );
}
