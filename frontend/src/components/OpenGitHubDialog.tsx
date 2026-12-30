import { useState } from 'react';
import { completeGitHubUrl, LIMITS, parseGitHubUrl } from '@git-time-museum/shared';
import { isStaticBuild } from '../data/api.ts';
import { Dialog } from './Dialog.tsx';
import { StaticBuildNotice } from './StaticBuildNotice.tsx';

interface OpenGitHubDialogProps {
  readonly onClose: () => void;
  readonly onOpen: (url: string) => void;
}

export function OpenGitHubDialog({ onClose, onOpen }: OpenGitHubDialogProps) {
  const [url, setUrl] = useState('');
  const [isInvalid, setIsInvalid] = useState(false);

  return (
    <Dialog title="Explore GitHub Repository" onClose={onClose}>
      {isStaticBuild ? (
        <StaticBuildNotice feature="Reading a GitHub repository" />
      ) : (
        <form
          className="form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            const address = completeGitHubUrl(url);
            if (parseGitHubUrl(address)) onOpen(address);
            else setIsInvalid(true);
          }}
        >
          <label className="field">
            <span>Repository address</span>
            <input
              type="text"
              inputMode="url"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                setIsInvalid(false);
              }}
              placeholder="https://github.com/owner/repository"
              spellCheck={false}
              autoComplete="off"
              aria-invalid={isInvalid}
              aria-describedby="github-hint"
            />
          </label>
          {isInvalid && (
            <p className="field-error" role="alert">
              Enter an address like https://github.com/owner/repository
            </p>
          )}
          <p className="hint" id="github-hint">
            Your local server asks the GitHub API for the latest{' '}
            {LIMITS.githubDefaultCommitsAnonymous} commits, or{' '}
            {LIMITS.githubDefaultCommitsWithToken} when it was started with a token. Clone a
            repository and open it locally to see its full history.
          </p>
          <button type="submit" className="button button--primary">
            Explore Repository
          </button>
        </form>
      )}
    </Dialog>
  );
}
