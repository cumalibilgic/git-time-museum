import { useEffect, useMemo, useRef, useState } from 'react';
import { createScene, type MuseumModel } from '../data/museumModel.ts';
import type { MuseumScene } from '../museum/scene/museumScene.ts';
import { plural } from '../timeline/format.ts';

type Step = 'grow' | 'halls' | 'exhibits' | 'time';

const GROWTH_MS = 9000;
const GROWTH_STEPS = 24;

interface IntroductionProps {
  readonly model: MuseumModel;
  readonly scene: MuseumScene;
  readonly currentHall: string;
  readonly selected: string | null;
  readonly reducedMotion: boolean;
  readonly onCommit: (index: number) => void;
  readonly onOverview: () => void;
  readonly onEntrance: () => void;
  readonly onHall: (id: string) => void;
  readonly onExhibit: (id: string) => void;
  readonly onTour: () => void;
  readonly onClose: () => void;
}

/**
 * A short introduction next to the museum. It never blocks the view: visitors can
 * try each step themselves, let the museum do it, or leave at any time.
 */
export function Introduction({
  model,
  scene,
  currentHall,
  selected,
  reducedMotion,
  onCommit,
  onOverview,
  onEntrance,
  onHall,
  onExhibit,
  onTour,
  onClose,
}: IntroductionProps) {
  const last = model.timeline.length - 1;
  const { state, texts, plan } = scene;
  // The latest state decides about the steps, not the one the growth just shows.
  const hall = useMemo(() => largestHall(createScene(model, last, false)), [model, last]);
  const steps: Step[] = ['grow', ...(hall ? (['halls'] as const) : []), 'exhibits', 'time'];
  const [step, setStep] = useState<Step>('grow');
  const [isGrown, setIsGrown] = useState(false);

  // Doing what a step describes completes it.
  if (step === 'halls' && currentHall !== plan.atriumId) setStep('exhibits');
  if (step === 'exhibits' && selected !== null) setStep('time');

  const actions = useRef({ onCommit, onOverview });
  useEffect(() => {
    actions.current = { onCommit, onOverview };
  });
  useEffect(() => {
    if (step !== 'grow') return undefined;
    actions.current.onOverview();
    actions.current.onCommit(0);
    const count = Math.min(last, reducedMotion ? 6 : GROWTH_STEPS);
    let position = 0;
    const timer = setInterval(
      () => {
        position += 1;
        if (position <= count) actions.current.onCommit(Math.round((position / count) * last));
        if (position < count) return;
        clearInterval(timer);
        setIsGrown(true);
      },
      GROWTH_MS / Math.max(6, count),
    );
    return () => {
      clearInterval(timer);
    };
  }, [step, last, reducedMotion]);

  const next = (): void => {
    if (step === 'grow') {
      onCommit(last);
      onEntrance();
    }
    setStep(steps[steps.indexOf(step) + 1] ?? 'time');
  };
  const exhibit = (): string | undefined => {
    const here = state.halls.get(currentHall)?.exhibits ?? [];
    const candidates = here.length > 0 ? here : [...state.exhibits.values()];
    return [...candidates].sort((a, b) => b.file.changeCount - a.file.changeCount)[0]?.id;
  };

  return (
    <section className="introduction" aria-label="Introduction">
      <p className="introduction__steps">
        Step {steps.indexOf(step) + 1} of {steps.length}
      </p>
      <div aria-live="polite">
        {step === 'grow' && (
          <>
            <h2>History builds the museum</h2>
            <p>
              You are watching {plural(last + 1, 'commit')} of this repository. New folders open
              halls, new files become exhibits, and removed ones disappear again.
            </p>
          </>
        )}
        {step === 'halls' && hall && (
          <>
            <h2>Every folder is a hall</h2>
            <p>Click a door, or a hall on the map, to walk there. Drag to look around.</p>
          </>
        )}
        {step === 'exhibits' && (
          <>
            <h2>Every file is an exhibit</h2>
            <p>Its shape shows the kind of file. Click one to see every commit that changed it.</p>
          </>
        )}
        {step === 'time' && (
          <>
            <h2>Now travel through time</h2>
            <p>
              Drag the timeline below: coloured bars are large changes. Press <kbd>/</kbd> to find any
              file, also a removed one.
            </p>
          </>
        )}
      </div>
      <div className="introduction__actions">
        {step === 'grow' && (
          <button type="button" className={isGrown ? 'button button--primary' : 'button'} onClick={next}>
            {isGrown ? 'Go inside' : 'Next'}
          </button>
        )}
        {step === 'halls' && hall && (
          <button type="button" className="button button--primary" onClick={() => { onHall(hall); }}>
            Take me to {texts.hall(hall)}
          </button>
        )}
        {step === 'exhibits' && (
          <button
            type="button"
            className="button button--primary"
            onClick={() => {
              const id = exhibit();
              if (id === undefined) setStep('time');
              else onExhibit(id);
            }}
          >
            Show me one
          </button>
        )}
        {step === 'time' && (
          <>
            <button type="button" className="button button--primary" onClick={onClose}>
              Start exploring
            </button>
            <button type="button" className="button button--quiet" onClick={onTour}>
              Watch the tour
            </button>
          </>
        )}
        {step !== 'time' && (
          <button type="button" className="button button--quiet" onClick={() => {
            if (step === 'grow') {
              onCommit(last);
              onEntrance();
            }
            onClose();
          }}>
            Skip introduction
          </button>
        )}
      </div>
    </section>
  );
}

/** The hall next to the atrium with the most exhibits. */
function largestHall({ state, plan }: MuseumScene): string | null {
  let best: { id: string; count: number } | null = null;
  for (const { hall, exhibits } of state.halls.values()) {
    if (hall.parentId !== plan.atriumId || exhibits.length === 0) continue;
    if (!best || exhibits.length > best.count) best = { id: hall.id, count: exhibits.length };
  }
  return best?.id ?? null;
}

/** A small offer in the corner for the first visit. */
export function IntroductionOffer({ onStart, onDismiss }: { readonly onStart: () => void; readonly onDismiss: () => void }) {
  return (
    <section className="introduction" aria-label="Introduction">
      <h2>First visit?</h2>
      <p>See in 30 seconds how a Git history becomes a building.</p>
      <div className="introduction__actions">
        <button type="button" className="button button--primary" onClick={onStart}>
          Show me
        </button>
        <button type="button" className="button button--quiet" onClick={onDismiss}>
          Not now
        </button>
      </div>
    </section>
  );
}
