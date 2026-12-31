import type { StageStatus } from '../hooks/useMuseumStage.ts';
import { Icon, type IconName } from './Icon.tsx';

interface LandingProps {
  readonly stage: StageStatus;
  /** What the demo behind the page shows at the moment. */
  readonly caption: string | null;
  readonly onDemo: () => void;
  readonly onLocal: () => void;
  readonly onGitHub: () => void;
  readonly onIntroduction: () => void;
}

const IDEAS: readonly { icon: IconName; title: string; text: string }[] = [
  { icon: 'hall', title: 'Folders are halls', text: 'Walk through the structure of your code.' },
  { icon: 'exhibit', title: 'Files are exhibits', text: 'Each one knows every commit that changed it.' },
  { icon: 'clock', title: 'Commits move time', text: 'Watch the building grow, move and shrink.' },
];

export function Landing({ stage, caption, onDemo, onLocal, onGitHub, onIntroduction }: LandingProps) {
  const is3D = stage === 'ready' || stage === 'checking';
  return (
    <main className="landing">
      <div className="landing__content">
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
        {is3D && (
          <button type="button" className="link landing__introduction" onClick={onIntroduction}>
            New here? Take the 30-second introduction
          </button>
        )}
        {!is3D && (
          <p className="landing__note" role="status">
            3D graphics are not available in this browser. Repositories open as an accessible list.
          </p>
        )}
        <ul className="landing__ideas">
          {IDEAS.map(({ icon, title, text }) => (
            <li key={title}>
              <Icon name={icon} />
              <strong>{title}</strong>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </div>
      {is3D && caption !== null && (
        <p className="landing__caption" aria-hidden="true">
          {caption}
        </p>
      )}
    </main>
  );
}
