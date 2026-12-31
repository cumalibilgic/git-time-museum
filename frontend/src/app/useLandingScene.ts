import { useEffect, useState } from 'react';
import { createScene, type MuseumModel } from '../data/museumModel.ts';
import { useMediaQuery } from '../hooks/useMediaQuery.ts';
import type { MuseumRenderer } from '../museum/MuseumRenderer.ts';
import { localPose } from '../museum/camera/viewpoints.ts';
import { formatDate } from '../timeline/format.ts';

const STEP_SECONDS = 0.62;
/** Time the finished building stays in view before the camera goes inside. */
const REST_SECONDS = 3.4;
const FADE_SECONDS = 0.8;
const INSIDE_SECONDS = 26;

const fade = (time: number, length: number): number =>
  Math.min(1, Math.max(0, Math.min(time, length - time) / FADE_SECONDS));

/**
 * The demo museum behind the start page: it grows commit by commit, then the
 * camera drifts through its atrium. Returns a caption that names what is shown.
 */
export function useLandingScene(
  renderer: MuseumRenderer | null,
  model: MuseumModel | null,
  isActive: boolean,
): string | null {
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)');
  const isNarrow = useMediaQuery('(max-width: 820px)');
  const [caption, setCaption] = useState<string | null>(null);

  useEffect(() => {
    if (!renderer || !model || !isActive) return undefined;
    const last = model.timeline.length - 1;
    const atrium = model.plan.halls.get(model.plan.atriumId);
    if (!atrium) return undefined;
    renderer.setSelected(null);
    renderer.setReducedMotion(isStill);
    // The title covers one side, so the building moves to the other one.
    renderer.setInsets(isNarrow ? 0 : -window.innerWidth * 0.36, isNarrow ? window.innerHeight * 0.64 : 0);

    let shown = -1;
    const show = (index: number): void => {
      if (index === shown) return;
      shown = index;
      renderer.setScene(createScene(model, index, false));
      const commit = model.history.commits[index];
      setCaption(
        `Demo repository, commit ${index + 1} of ${last + 1}, ${formatDate(commit?.committedAt ?? '')}`,
      );
    };
    const growth = (last + 1) * STEP_SECONDS + REST_SECONDS;
    const start = performance.now();
    let frame = 0;
    const draw = (time: number): void => {
      const seconds = isStill ? growth - REST_SECONDS / 2 : (Math.max(0, time - start) / 1000) % (growth + INSIDE_SECONDS);
      if (seconds < growth) {
        show(Math.min(last, Math.floor(seconds / STEP_SECONDS)));
        renderer.setShot({ overviewTurn: isStill ? 0.1 : -0.25 + (seconds / growth) * 0.5 }, isStill ? 1 : fade(seconds, growth));
      } else {
        const inside = seconds - growth;
        const t = inside / INSIDE_SECONDS;
        show(last);
        renderer.setShot(
          localPose(atrium, 1.7 - t * 2.4, 0.9 + t * 3.2, 1.62, 0.14 - t * 0.2, 0.09 - t * 0.05),
          fade(inside, INSIDE_SECONDS),
        );
      }
      if (!isStill) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      renderer.setInsets(0, 0);
      renderer.endShots();
    };
  }, [renderer, model, isActive, isStill, isNarrow]);
  return caption;
}
