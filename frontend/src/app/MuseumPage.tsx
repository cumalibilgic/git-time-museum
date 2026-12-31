import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { CommitCard } from '../components/CommitCard.tsx';
import { ErrorNotice } from '../components/ErrorNotice.tsx';
import { EvolutionPanel } from '../components/EvolutionPanel.tsx';
import { ExhibitDetails } from '../components/ExhibitDetails.tsx';
import { HallList } from '../components/HallList.tsx';
import { HelpDialog } from '../components/HelpDialog.tsx';
import { Icon } from '../components/Icon.tsx';
import { Introduction, IntroductionOffer } from '../components/Introduction.tsx';
import { ListView } from '../components/ListView.tsx';
import { MuseumMap } from '../components/MuseumMap.tsx';
import { SearchDialog, type SearchScope } from '../components/SearchDialog.tsx';
import { SettingsMenu, type ViewSettings } from '../components/SettingsMenu.tsx';
import { ShareDialog } from '../components/ShareDialog.tsx';
import { SourcePanel } from '../components/SourcePanel.tsx';
import { TimelineBar } from '../components/TimelineBar.tsx';
import { WalkPad } from '../components/WalkPad.tsx';
import { folderOf, standingAt, visitIndex } from '@git-time-museum/shared';
import { createScene, type MuseumModel } from '../data/museumModel.ts';
import { rememberWelcome, wasWelcomed } from '../data/preferences.ts';
import { useMediaQuery } from '../hooks/useMediaQuery.ts';
import type { Stage } from '../hooks/useMuseumStage.ts';
import { usePlayback } from '../hooks/usePlayback.ts';
import { useSceneGestures } from '../hooks/useSceneGestures.ts';
import { useShortcuts } from '../hooks/useShortcuts.ts';
import { useTour } from '../hooks/useTour.ts';
import type { MuseumScene } from '../museum/scene/museumScene.ts';
import type { WalkInput } from '../museum/MuseumRenderer.ts';
import { nextMajor } from '../timeline/events.ts';
import { plural } from '../timeline/format.ts';
import { CameraChannel } from './cameraFeed.ts';

type PanelTab = 'museum' | 'exhibit' | 'evolution' | 'source';
type OpenDialog = 'none' | 'share' | 'help' | 'search';

const TABS: readonly (readonly [PanelTab, string])[] = [
  ['museum', 'Museum'],
  ['exhibit', 'Exhibit'],
  ['evolution', 'Evolution'],
  ['source', 'Source'],
];

interface MuseumPageProps {
  readonly model: MuseumModel;
  readonly stage: Stage;
  readonly canvas: RefObject<HTMLCanvasElement | null>;
  readonly startInList: boolean;
  readonly startWithIntroduction: boolean;
  readonly onExit: () => void;
  readonly onBranch: (branch: string) => void;
  readonly onLoadOlder?: (() => void) | undefined;
}

export function MuseumPage({ model, stage, canvas, startInList, startWithIntroduction, onExit, onBranch, onLoadOlder }: MuseumPageProps) {
  const { history, timeline } = model;
  const { renderer } = stage;
  const isNarrow = useMediaQuery('(max-width: 820px)');
  const isTouch = useMediaQuery('(pointer: coarse)');
  const prefersReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

  const [index, setIndex] = useState(timeline.length - 1);
  const [selected, setSelected] = useState<string | null>(null);
  const [currentHall, setCurrentHall] = useState('');
  const [mode, setMode] = useState<'guided' | 'free'>('guided');
  const [prefersList, setPrefersList] = useState(startInList);
  const [isPanelOpen, setIsPanelOpen] = useState(!isNarrow);
  const [tab, setTab] = useState<PanelTab>('museum');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isInterfaceHidden, setIsInterfaceHidden] = useState(false);
  const [dialog, setDialog] = useState<OpenDialog>('none');
  const [searchScope, setSearchScope] = useState<SearchScope>('files');
  const [introduction, setIntroduction] = useState<'off' | 'offer' | 'running'>(() =>
    startWithIntroduction ? 'running' : wasWelcomed() ? 'off' : 'offer',
  );
  /** An exhibit to walk to as soon as the museum shows its commit. */
  const destination = useRef<string | null>(null);
  const [settings, setSettings] = useState<ViewSettings>({
    showHighlights: true,
    privateNames: false,
    reducedMotion: prefersReducedMotion,
  });
  const { privateNames, reducedMotion } = settings;
  const channel = useMemo(() => new CameraChannel(), []);

  const has3D = stage.status === 'ready' || stage.status === 'checking';
  const isList = prefersList || !has3D;
  const scene = useMemo(() => createScene(model, index, privateNames), [model, index, privateNames]);
  const selectedLife = selected === null ? undefined : timeline.life(selected);
  const exhibit = selected === null ? undefined : scene.state.exhibits.get(selected);

  const selectCommit = useCallback(
    (target: number) => {
      setIndex(timeline.clamp(target));
    },
    [timeline],
  );
  const playback = usePlayback(index, timeline.length, selectCommit);
  const tour = useTour({ model, renderer, reducedMotion, privateNames, quality: stage.quality, onCommit: selectCommit });
  const isTouring = tour.state.mode !== 'idle';

  // --- renderer synchronisation ---
  // The handlers come first: setting a scene already reports the camera.
  const { handlers } = stage;
  useEffect(() => {
    const surface = canvas.current;
    handlers.current = {
      onPick: () => undefined,
      onCamera: (report) => {
        channel.publish(report);
        setCurrentHall(report.hallId);
        surface?.setAttribute('data-camera', [report.x, report.z, report.yaw].map((v) => v.toFixed(2)).join(','));
      },
    };
    return () => {
      handlers.current = null;
    };
  }, [handlers, channel, canvas]);
  useEffect(() => {
    renderer?.setScene(scene);
    const target = destination.current;
    destination.current = null;
    if (target !== null) renderer?.focusExhibit(target);
  }, [renderer, scene]);
  useEffect(() => {
    renderer?.setSelected(isTouring ? null : (exhibit?.id ?? null));
  }, [renderer, exhibit, isTouring]);
  useEffect(() => {
    renderer?.setReducedMotion(reducedMotion);
  }, [renderer, reducedMotion]);
  const hasSidePanel = isPanelOpen && !isNarrow && !isInterfaceHidden && !isTouring;
  useEffect(() => {
    renderer?.setInsets(hasSidePanel ? 340 : 0, isInterfaceHidden || isTouring ? 0 : 84);
  }, [renderer, hasSidePanel, isInterfaceHidden, isTouring]);

  // --- actions ---
  const goToHall = useCallback(
    (id: string) => {
      setCurrentHall(id);
      renderer?.goToHall(id);
      if (isNarrow) setIsPanelOpen(false);
    },
    [renderer, isNarrow],
  );
  const selectExhibit = useCallback(
    (id: string) => {
      setSelected(id);
      setTab('exhibit');
      setIsPanelOpen(true);
      renderer?.focusExhibit(id);
    },
    [renderer],
  );
  /** Shows a file wherever and whenever it exists. */
  const visitFile = (id: string): void => {
    const life = timeline.life(id);
    if (!life) return;
    playback.pause();
    const target = visitIndex(life, index);
    setSelected(id);
    setTab('exhibit');
    setIsPanelOpen(true);
    setDialog('none');
    if (target !== index) {
      destination.current = id;
      selectCommit(target);
    } else if (scene.state.exhibits.has(id)) {
      renderer?.focusExhibit(id);
    } else {
      // The archive holds files that have no place of their own in the hall.
      const hall = model.plan.hallFor(folderOf(standingAt(life, index).span.path));
      if (scene.state.halls.has(hall)) goToHall(hall);
      setIsPanelOpen(true);
    }
  };
  const openSearch = (scope: SearchScope): void => {
    setSearchScope(scope);
    setIsMenuOpen(false);
    setDialog('search');
  };
  const closeIntroduction = (): void => {
    rememberWelcome();
    setIntroduction('off');
  };
  const startIntroduction = (): void => {
    rememberWelcome();
    playback.pause();
    setDialog('none');
    setSelected(null);
    setMode('guided');
    setTab('museum');
    setIntroduction('running');
  };
  const onSceneClick = useCallback(
    (clientX: number, clientY: number) => {
      const target = renderer?.pickAt(clientX, clientY);
      switch (target?.kind) {
        case 'exhibit':
          selectExhibit(target.exhibitId);
          break;
        case 'hall':
          goToHall(target.hallId);
          break;
        case 'corridor':
          renderer?.goToCorridor(target.hallId);
          break;
        case 'floor':
          renderer?.walkTo(target.point);
          break;
        default:
      }
    },
    [renderer, selectExhibit, goToHall],
  );
  useSceneGestures(canvas, renderer, !isList && !isTouring, onSceneClick);

  const walk = (input: WalkInput): void => {
    if (input.forward !== 0 || input.strafe !== 0) setMode('free');
    renderer?.setWalkInput(input);
  };
  const startTour = (): void => {
    if (!renderer) return;
    playback.pause();
    setPrefersList(false);
    setIsMenuOpen(false);
    setIsInterfaceHidden(false);
    if (introduction !== 'off') closeIntroduction();
    tour.start();
  };
  const focus = (): void => {
    if (exhibit) renderer?.focusExhibit(exhibit.id);
  };
  const step = (target: number): void => {
    playback.pause();
    selectCommit(target);
  };

  const jumpToMajor = (direction: -1 | 1): void => {
    const target = nextMajor(model.majorCommits, index, direction);
    if (target !== null) step(target);
  };

  const always = {
    Escape: () => {
      if (isTouring) tour.stop();
      else if (isInterfaceHidden) setIsInterfaceHidden(false);
      else setIsMenuOpen(false);
    },
  };
  useShortcuts({
    canWalk: renderer !== null && !isList && !isTouring,
    onWalk: walk,
    actions: isTouring
      ? { ...always, Space: tour.togglePause }
      : {
          ...always,
          Space: playback.toggle,
          Comma: () => { step(index - 1); },
          Period: () => { step(index + 1); },
          Home: () => { step(0); },
          End: () => { step(timeline.length - 1); },
          PageUp: () => { jumpToMajor(-1); },
          PageDown: () => { jumpToMajor(1); },
          Search: () => { openSearch('files'); },
          Help: () => { setDialog('help'); },
          KeyR: () => renderer?.resetCamera(),
          KeyF: focus,
          KeyO: () => renderer?.showOverview(),
          KeyT: startTour,
          KeyL: () => { setPrefersList(!prefersList); },
          KeyP: () => { setIsPanelOpen(!isPanelOpen); },
          KeyH: () => { setIsInterfaceHidden(!isInterfaceHidden); },
        },
  });

  // The offer steps back as soon as visitors find their own way.
  const isOffered = introduction === 'offer' && index === timeline.length - 1 && selected === null;
  const repositoryName = scene.texts.repository();
  const shotCommit = tour.state.mode === 'idle' ? null : tour.state.shot;

  return (
    <div
      className={['museum', hasSidePanel ? 'museum--panel' : '', isList ? 'museum--list' : ''].join(' ')}
      data-testid="museum"
      data-ready={isList || renderer !== null}
      data-hall={currentHall}
      data-commit={index}
      data-tour={tour.state.mode}
    >
      {!isInterfaceHidden && !isTouring && (
        <header className="top-bar">
          <button type="button" className="brand" onClick={onExit} title="Back to the start page">
            Git Time Museum
          </button>
          <span className="top-bar__repository" title={repositoryName}>
            {repositoryName}
          </span>
          <label className="top-bar__branch">
            <span className="visually-hidden">Branch</span>
            <select
              value={history.branch}
              disabled={history.branches.length < 2 || privateNames}
              onChange={(event) => {
                onBranch(event.target.value);
              }}
            >
              {privateNames ? (
                <option value={history.branch}>Branch</option>
              ) : (
                history.branches.map((branch) => <option key={branch}>{branch}</option>)
              )}
            </select>
          </label>
          <div className="top-bar__actions">
            <button type="button" className="search-button" aria-label="Find a file" title="Find a file or a commit (/)" onClick={() => { openSearch('files'); }}>
              <Icon name="search" /> <span>Find a file</span> <kbd aria-hidden="true">/</kbd>
            </button>
            <button type="button" className="button button--quiet" aria-label="Cinematic Tour" disabled={!renderer} onClick={startTour}>
              <Icon name="film" /> <span>Cinematic Tour</span>
            </button>
            <button type="button" className="button button--quiet" aria-label="Share" disabled={!renderer || isList} onClick={() => { setDialog('share'); }}>
              <Icon name="share" /> <span>Share</span>
            </button>
            {has3D && (
              <button type="button" className="icon-button" aria-label="List view" aria-pressed={isList} title="List view (L)" onClick={() => { setPrefersList(!prefersList); }}>
                <Icon name="list" />
              </button>
            )}
            <button type="button" className="icon-button" aria-label="View settings" aria-expanded={isMenuOpen} title="View settings" onClick={() => { setIsMenuOpen(!isMenuOpen); }}>
              <Icon name="settings" />
            </button>
            <button type="button" className="icon-button" aria-label="Help" title="Controls" onClick={() => { setDialog('help'); }}>
              <Icon name="help" />
            </button>
            <button type="button" className="icon-button" aria-label="Side panel" aria-expanded={isPanelOpen} title="Side panel (P)" onClick={() => { setIsPanelOpen(!isPanelOpen); }}>
              <Icon name="panel" />
            </button>
          </div>
          {isMenuOpen && (
            <SettingsMenu settings={settings} onChange={setSettings} quality={stage.quality} isAutomatic={stage.isAutomatic} onQuality={stage.chooseQuality} />
          )}
        </header>
      )}

      {isList && <ListView scene={scene} selected={exhibit?.id ?? null} currentHall={currentHall} onSelect={selectExhibit} />}

      {!isList && !isInterfaceHidden && !isTouring && (
        <>
          <div className="hall-title" aria-live="polite">
            <p>{describePlace(scene, currentHall)}</p>
            <h1>{scene.texts.hall(scene.state.halls.has(currentHall) ? currentHall : '')}</h1>
          </div>
          <div className="camera-controls" role="group" aria-label="Camera">
            <div className="segmented" role="group" aria-label="Navigation mode">
              <button type="button" aria-pressed={mode === 'guided'} onClick={() => { setMode('guided'); }}>
                Guided
              </button>
              <button type="button" aria-pressed={mode === 'free'} onClick={() => { setMode('free'); }}>
                Free Explore
              </button>
            </div>
            <button type="button" className="icon-button" aria-label="Reset Camera" title="Reset Camera (R)" onClick={() => renderer?.resetCamera()}>
              <Icon name="reset" />
            </button>
            <button type="button" className="icon-button" aria-label="Focus Exhibit" title="Focus Exhibit (F)" disabled={!exhibit} onClick={focus}>
              <Icon name="focus" />
            </button>
            <button type="button" className="icon-button" aria-label="Show whole building" title="Whole building (O)" onClick={() => renderer?.showOverview()}>
              <Icon name="overview" />
            </button>
          </div>
          {mode === 'free' && isTouch && <WalkPad onInput={walk} />}
          {introduction !== 'running' && !(isNarrow && isPanelOpen) && (
            <div className="corner">
              {isOffered && <IntroductionOffer onStart={startIntroduction} onDismiss={closeIntroduction} />}
              {settings.showHighlights && !(isNarrow && isOffered) && (
                <CommitCard model={model} index={index} privateNames={privateNames} />
              )}
            </div>
          )}
          {introduction === 'running' && renderer && (
            <Introduction
              model={model}
              scene={scene}
              currentHall={currentHall}
              selected={selected}
              reducedMotion={reducedMotion}
              onCommit={step}
              onOverview={() => { renderer.showOverview(); }}
              onEntrance={() => { renderer.resetCamera(); }}
              onHall={goToHall}
              onExhibit={selectExhibit}
              onTour={startTour}
              onClose={closeIntroduction}
            />
          )}
        </>
      )}

      {isPanelOpen && !isInterfaceHidden && !isTouring && (
        <aside className="side-panel" aria-label="Museum information">
          <div className="tabs" role="tablist">
            {TABS.map(([id, label]) => (
              <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls="side-panel-content" onClick={() => { setTab(id); }}>
                {label}
              </button>
            ))}
            <button type="button" className="icon-button" aria-label="Close panel" onClick={() => { setIsPanelOpen(false); }}>
              <Icon name="close" />
            </button>
          </div>
          <div className="side-panel__content" id="side-panel-content" role="tabpanel" aria-labelledby={`tab-${tab}`}>
            {tab === 'museum' && (
              <>
                <MuseumMap scene={scene} currentHall={currentHall} onSelect={goToHall} camera={isList ? undefined : channel} />
                <p className="summary">
                  {plural(scene.state.halls.size, 'hall')}, {plural(timeline.snapshot(index).files.size, 'file')} at commit {index + 1}
                </p>
                <HallList scene={scene} currentHall={currentHall} onSelect={goToHall} />
              </>
            )}
            {tab === 'exhibit' &&
              (selectedLife ? (
                <ExhibitDetails model={model} index={index} life={selectedLife} exhibit={exhibit} texts={scene.texts} privateNames={privateNames} onFocus={isList ? undefined : focus} onSelectCommit={step} onVisit={() => { visitFile(selectedLife.id); }} />
              ) : (
                <div className="empty">
                  <p>Select an exhibit to see every commit that changed it.</p>
                  <button type="button" className="button" onClick={() => { openSearch('files'); }}>
                    <Icon name="search" /> Find a file
                  </button>
                </div>
              ))}
            {tab === 'evolution' && <EvolutionPanel model={model} index={index} privateNames={privateNames} onSelect={step} />}
            {tab === 'source' && <SourcePanel history={history} scene={scene} privateNames={privateNames} onLoadOlder={onLoadOlder} />}
          </div>
        </aside>
      )}

      {!isInterfaceHidden && !isTouring && (
        <TimelineBar model={model} index={index} playback={playback} privateNames={privateNames} onSelect={selectCommit} onFindCommit={() => { openSearch('commits'); }} />
      )}

      {tour.state.mode === 'tour' && (
        <div className="tour">
          <div className="tour__bars" aria-hidden="true" />
          {shotCommit && (
            <CommitCard model={model} index={shotCommit.commitIndex} eyebrow={shotCommit.card.eyebrow} facts={shotCommit.card.facts} privateNames={privateNames} />
          )}
          <div className="tour__controls" role="group" aria-label="Tour">
            <span>
              {tour.state.shotNumber} / {tour.state.shots}
            </span>
            <button type="button" className="button" onClick={tour.togglePause}>
              {tour.state.isPaused ? 'Resume Tour' : 'Pause Tour'}
            </button>
            <button type="button" className="button" onClick={tour.stop}>
              End Tour
            </button>
          </div>
        </div>
      )}
      {tour.state.mode === 'recording' && (
        <div className="recording" role="dialog" aria-label="Recording">
          <RecordingPreview canvas={tour.previewCanvas} />
          <p role="status">
            Recording shot {tour.state.shotNumber} of {tour.state.shots}. Keep this tab visible.
          </p>
          <button type="button" className="button" onClick={tour.stop}>
            Cancel Recording
          </button>
        </div>
      )}
      {tour.recordingError !== null && (
        <div className="toast">
          <ErrorNotice error={tour.recordingError} />
          <p>You can still download a PNG picture from the Share menu.</p>
          <button type="button" className="button" onClick={tour.clearError}>
            Dismiss
          </button>
        </div>
      )}
      {isInterfaceHidden && !isTouring && (
        <button type="button" className="restore" onClick={() => { setIsInterfaceHidden(false); }}>
          Show interface
        </button>
      )}

      {dialog === 'share' && renderer && (
        <ShareDialog
          model={model}
          index={index}
          renderer={renderer}
          exhibit={exhibit}
          currentHall={currentHall}
          quality={stage.quality}
          privateNames={privateNames}
          onPrivateNames={(enabled) => { setSettings({ ...settings, privateNames: enabled }); }}
          onRecord={() => {
            setDialog('none');
            playback.pause();
            tour.record();
          }}
          onClose={() => { setDialog('none'); }}
        />
      )}
      {dialog === 'help' && (
        <HelpDialog
          onClose={() => { setDialog('none'); }}
          onIntroduction={renderer && !isList ? startIntroduction : undefined}
        />
      )}
      {dialog === 'search' && (
        <SearchDialog
          model={model}
          index={index}
          texts={scene.texts}
          scope={searchScope}
          privateNames={privateNames}
          onScope={setSearchScope}
          onClose={() => { setDialog('none'); }}
          onSelectFile={visitFile}
          onSelectCommit={(target) => {
            step(target);
            setDialog('none');
          }}
        />
      )}
    </div>
  );
}

/** Folders in different places can share a name, so the parent is mentioned. */
function describePlace(scene: MuseumScene, hallId: string): string {
  const parent = scene.plan.halls.get(hallId)?.parentId;
  if (parent === null || parent === undefined) return 'Atrium';
  return parent === '' ? 'Hall' : `Hall in ${scene.texts.hall(parent)}`;
}

function RecordingPreview({ canvas }: { readonly canvas: HTMLCanvasElement | null }) {
  const attach = useCallback(
    (host: HTMLDivElement | null) => {
      if (host && canvas) host.replaceChildren(canvas);
    },
    [canvas],
  );
  return <div className="recording__preview" ref={attach} />;
}
