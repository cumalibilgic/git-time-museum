import { useEffect } from 'react';
import { createScene, type MuseumModel } from '../data/museumModel.ts';
import { useMediaQuery } from '../hooks/useMediaQuery.ts';
import type { MuseumRenderer } from '../museum/MuseumRenderer.ts';
import { localPose } from '../museum/camera/viewpoints.ts';

/** Slow camera drift through the demo atrium behind the start page. */
export function useLandingScene(
  renderer: MuseumRenderer | null,
  model: MuseumModel | null,
  isActive: boolean,
): void {
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)');
  useEffect(() => {
    if (!renderer || !model || !isActive) return undefined;
    renderer.setInsets(0, 0);
    renderer.setSelected(null);
    renderer.setScene(createScene(model, model.timeline.length - 1, false));
    const atrium = model.plan.halls.get(model.plan.atriumId);
    if (!atrium) return undefined;
    const start = performance.now();
    let frame = 0;
    const draw = (time: number): void => {
      const seconds = Math.max(0, time - start) / 1000;
      const phase = isStill ? 0 : Math.sin(seconds * 0.09);
      renderer.setShot(
        localPose(atrium, 2.1 + phase * 0.9, 1.1 + (1 - Math.cos(seconds * 0.07)) * (isStill ? 0 : 0.9), 1.62, 0.2 + phase * 0.05, 0.1),
        Math.min(1, isStill ? 1 : seconds / 1.2),
      );
      if (!isStill) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      renderer.endShots();
    };
  }, [renderer, model, isActive, isStill]);
}
