import { useEffect, type RefObject } from 'react';
import type { MuseumRenderer } from '../museum/MuseumRenderer.ts';

const CLICK_TOLERANCE = 6;

/** Drag to look around, wheel to step, click to point at something. */
export function useSceneGestures(
  canvas: RefObject<HTMLCanvasElement | null>,
  renderer: MuseumRenderer | null,
  isEnabled: boolean,
  onClick: (clientX: number, clientY: number) => void,
): void {
  useEffect(() => {
    const element = canvas.current;
    if (!element || !renderer || !isEnabled) return undefined;
    let drag: { id: number; x: number; y: number; distance: number } | null = null;

    const onDown = (event: PointerEvent): void => {
      if (event.button !== 0 || drag) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, distance: 0 };
      element.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent): void => {
      if (!drag) {
        if (event.pointerType === 'mouse') {
          const target = renderer.pickAt(event.clientX, event.clientY);
          element.style.cursor = target && target.kind !== 'floor' ? 'pointer' : 'grab';
        }
        return;
      }
      if (event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      drag = { ...drag, x: event.clientX, y: event.clientY, distance: drag.distance + Math.hypot(dx, dy) };
      if (drag.distance < CLICK_TOLERANCE) return;
      element.style.cursor = 'grabbing';
      const scale = (event.pointerType === 'touch' ? 2.4 : 1.7) / element.clientHeight;
      renderer.look(dx * scale, dy * scale);
    };
    const onUp = (event: PointerEvent): void => {
      if (event.pointerId !== drag?.id) return;
      const isClick = drag.distance < CLICK_TOLERANCE && event.type === 'pointerup';
      drag = null;
      element.style.cursor = 'grab';
      if (isClick) onClick(event.clientX, event.clientY);
    };
    const onWheel = (event: WheelEvent): void => {
      event.preventDefault();
      renderer.step(Math.max(-0.9, Math.min(0.9, -event.deltaY * 0.006)));
    };
    element.addEventListener('pointerdown', onDown);
    element.addEventListener('pointermove', onMove);
    element.addEventListener('pointerup', onUp);
    element.addEventListener('pointercancel', onUp);
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      element.removeEventListener('pointerdown', onDown);
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerup', onUp);
      element.removeEventListener('pointercancel', onUp);
      element.removeEventListener('wheel', onWheel);
      element.style.cursor = '';
    };
  }, [canvas, renderer, isEnabled, onClick]);
}
