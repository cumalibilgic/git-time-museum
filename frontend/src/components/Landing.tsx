import type { StageStatus } from '../hooks/useMuseumStage.ts';

interface LandingProps {
  readonly stage: StageStatus;
  readonly onDemo: () => void;
  readonly onLocal: () => void;
  readonly onGitHub: () => void;
}

export function Landing({ stage, onDemo, onLocal, onGitHub }: LandingProps) {
  return (
    <main className="landing">
      <div className="landing__content">
        <p className="landing__mark" aria-hidden="true" />
        <h1>Git Time Museum</h1>
        <p className="landing__lead">Explore your repository&rsquo;s history as a living 3D museum.</p>
        <div className="landing__actions">
          <button type="button" className="button button--primary" onClick={onDemo}>
            Explore Demo Museum
          </button>
          <button type="button" className="button" onClick={onLocal}>
            Open Local Repository
          </button>
          <button type="button" className="button" onClick={onGitHub}>
            Explore GitHub Repository
          </button>
        </div>
        {(stage === 'unsupported' || stage === 'lost') && (
          <p className="landing__note" role="status">
            3D graphics are not available in this browser. Repositories open as an accessible list.
          </p>
        )}
      </div>
    </main>
  );
}
