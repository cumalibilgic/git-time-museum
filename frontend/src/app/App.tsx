import { useCallback, useEffect, useRef, useState } from 'react';
import type { RepositoryHistory } from '@git-time-museum/shared';
import { ErrorNotice } from '../components/ErrorNotice.tsx';
import { Landing } from '../components/Landing.tsx';
import { LoadingScreen } from '../components/LoadingScreen.tsx';
import { OpenGitHubDialog } from '../components/OpenGitHubDialog.tsx';
import { OpenLocalDialog } from '../components/OpenLocalDialog.tsx';
import { isStaticBuild, openDemo, openGitHub, openLocal, type OpenOptions } from '../data/api.ts';
import { createModel, type MuseumModel } from '../data/museumModel.ts';
import { useMuseumStage } from '../hooks/useMuseumStage.ts';
import { MuseumPage } from './MuseumPage.tsx';
import { readLaunchOptions } from './launchOptions.ts';
import { describeVisit, readVisit, type Source, type Visit } from './navigation.ts';
import { useLandingScene } from './useLandingScene.ts';

type Screen =
  | { readonly kind: 'landing' }
  | { readonly kind: 'loading'; readonly name: string; readonly step: string }
  | {
      readonly kind: 'museum';
      readonly model: MuseumModel;
      readonly source: Source;
      readonly options: OpenOptions;
    };

const STEPS = {
  demo: 'Opening the bundled history…',
  local: 'Reading commits with Git…',
  github: 'Requesting commits from GitHub…',
} as const;

function load(source: Source, options: OpenOptions, signal: AbortSignal): Promise<RepositoryHistory> {
  switch (source.kind) {
    case 'demo':
      return openDemo();
    case 'local':
      return openLocal(source.path, options, signal);
    case 'github':
      return openGitHub(source.url, options, signal);
  }
}

function describe(source: Source): string {
  if (source.kind === 'demo') return 'Ocean Research Platform';
  return source.kind === 'local' ? source.path : source.url.replace('https://github.com/', '');
}

/** Every museum has an entry in the browser history, so reload and back work. */
function remember(visit: Visit | null): void {
  const { search, state } = describeVisit(visit, window.location.search);
  const url = window.location.pathname + search;
  if (search === window.location.search) window.history.replaceState(state, '', url);
  else window.history.pushState(state, '', url);
}

/** The static build has no server, so links to repositories lead to the start page. */
function currentVisit(): Visit | null {
  const visit = readVisit(window.location.search, window.history.state);
  return isStaticBuild && visit?.source.kind !== 'demo' ? null : visit;
}

/** Lets the browser paint the loading screen before a long calculation. */
const nextPaint = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve, 0));
  });

export function App() {
  const [launch] = useState(() => readLaunchOptions(window.location.search));
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useMuseumStage(canvas, launch.quality);
  const [screen, setScreen] = useState<Screen>({ kind: 'landing' });
  const [dialog, setDialog] = useState<'none' | 'local' | 'github'>('none');
  const [error, setError] = useState<unknown>(null);
  const [demoModel, setDemoModel] = useState<MuseumModel | null>(null);
  const [withIntroduction, setWithIntroduction] = useState(false);
  const request = useRef<AbortController | null>(null);

  const open = useCallback(async (source: Source, options: OpenOptions = {}): Promise<void> => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setDialog('none');
    setError(null);
    remember({ source, options });
    const name = describe(source);
    setScreen({ kind: 'loading', name, step: STEPS[source.kind] });
    try {
      const history = await load(source, options, controller.signal);
      setScreen({
        kind: 'loading',
        name,
        step: `Drawing the floor plan for ${history.commits.length.toLocaleString('en')} commits…`,
      });
      await nextPaint();
      const model = createModel(history);
      if (controller.signal.aborted) return;
      setScreen({ kind: 'museum', model, source, options });
    } catch (problem) {
      if (controller.signal.aborted) return;
      setError(problem);
      remember(null);
      setScreen({ kind: 'landing' });
    }
  }, []);

  const leave = (): void => {
    request.current?.abort();
    remember(null);
    setWithIntroduction(false);
    setScreen({ kind: 'landing' });
  };

  // The start page shows the real demo museum behind its title.
  useEffect(() => {
    let isActive = true;
    openDemo()
      .then((history) => {
        if (isActive) setDemoModel(createModel(history));
      })
      .catch(setError);
    return () => {
      isActive = false;
    };
  }, []);
  const caption = useLandingScene(stage.renderer, demoModel, screen.kind === 'landing');

  useEffect(() => {
    const follow = (): void => {
      const visit = currentVisit();
      if (visit) {
        void open(visit.source, visit.options);
        return;
      }
      request.current?.abort();
      setScreen({ kind: 'landing' });
    };
    if (currentVisit()) follow();
    window.addEventListener('popstate', follow);
    return () => {
      window.removeEventListener('popstate', follow);
    };
  }, [open]);

  const museum = screen.kind === 'museum' ? screen : null;
  return (
    <>
      <canvas
        ref={canvas}
        className="stage"
        role="img"
        aria-label="3D museum. The list view offers the same information as text."
      />
      {screen.kind === 'landing' && (
        <Landing
          stage={stage.status}
          caption={caption}
          onDemo={() => void open({ kind: 'demo' })}
          onIntroduction={() => {
            setWithIntroduction(true);
            void open({ kind: 'demo' });
          }}
          onLocal={() => { setDialog('local'); }}
          onGitHub={() => { setDialog('github'); }}
        />
      )}
      {screen.kind === 'loading' && (
        <LoadingScreen
          name={screen.name}
          step={screen.step}
          onCancel={leave}
        />
      )}
      {museum && stage.status === 'checking' && (
        <LoadingScreen name={museum.model.history.name} step="Lighting the halls…" />
      )}
      {museum && stage.status !== 'checking' && (
        <MuseumPage
          key={`${museum.model.history.source.location}#${museum.model.history.branch}#${museum.model.timeline.length}`}
          model={museum.model}
          stage={stage}
          canvas={canvas}
          startInList={launch.listView && !withIntroduction}
          startWithIntroduction={withIntroduction}
          onExit={leave}
          onBranch={(branch) => void open(museum.source, { ...museum.options, branch })}
          onLoadOlder={
            museum.model.history.hasOlderCommits
              ? () =>
                  void open(museum.source, {
                    ...museum.options,
                    maxCommits: museum.model.timeline.length * 2,
                  })
              : undefined
          }
        />
      )}
      {error !== null && screen.kind === 'landing' && dialog === 'none' && (
        <div className="toast">
          <ErrorNotice error={error} />
          <button type="button" className="button" onClick={() => { setError(null); }}>
            Dismiss
          </button>
        </div>
      )}
      {dialog === 'local' && (
        <OpenLocalDialog onClose={() => { setDialog('none'); }} onOpen={(path) => void open({ kind: 'local', path })} />
      )}
      {dialog === 'github' && (
        <OpenGitHubDialog onClose={() => { setDialog('none'); }} onOpen={(url) => void open({ kind: 'github', url })} />
      )}
    </>
  );
}
