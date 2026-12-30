import { useEffect, useRef, useState, type RefObject } from 'react';
import type { CameraReport, MuseumRenderer } from '../museum/MuseumRenderer.ts';
import type { Pick } from '../museum/camera/picking.ts';
import { detectQuality, isWebGLAvailable, type QualityLevel } from '../museum/quality.ts';
import { STONE_THEME } from '../museum/theme.ts';

/** `checking` until the 3D module is loaded, then a renderer or a reason. */
export type StageStatus = 'checking' | 'ready' | 'unsupported' | 'lost';

export interface StageHandlers {
  onPick(target: Pick): void;
  onCamera(report: CameraReport): void;
}

export interface Stage {
  readonly status: StageStatus;
  readonly renderer: MuseumRenderer | null;
  readonly quality: QualityLevel;
  /** Replaced by whichever screen is currently in charge of the museum. */
  readonly handlers: RefObject<StageHandlers | null>;
  chooseQuality(level: QualityLevel | 'auto'): void;
  readonly isAutomatic: boolean;
}

/** Owns the renderer for as long as the canvas is on the page. */
export function useMuseumStage(
  canvas: RefObject<HTMLCanvasElement | null>,
  requestedQuality: QualityLevel | null,
): Stage {
  const [renderer, setRenderer] = useState<MuseumRenderer | null>(null);
  const [status, setStatus] = useState<StageStatus>('checking');
  const [quality, setQuality] = useState<QualityLevel>(() => requestedQuality ?? detectQuality());
  const [isAutomatic, setIsAutomatic] = useState(requestedQuality === null);
  const handlers = useRef<StageHandlers | null>(null);
  const initial = useRef({ quality, isAutomatic });

  useEffect(() => {
    const element = canvas.current;
    if (!element) return undefined;
    let instance: MuseumRenderer | null = null;
    let cancelled = false;

    const start = async (): Promise<void> => {
      if (!isWebGLAvailable()) {
        setStatus('unsupported');
        return;
      }
      const [{ MuseumRenderer: Renderer }] = await Promise.all([
        import('../museum/MuseumRenderer.ts'),
        // Signs are painted once, so their font has to be there first.
        document.fonts.load(`300 40px ${STONE_THEME.displayFont}`),
        document.fonts.load(`500 40px ${STONE_THEME.displayFont}`),
      ]);
      if (cancelled) return;
      instance = new Renderer(
        element,
        STONE_THEME,
        {
          pick: (target) => handlers.current?.onPick(target),
          camera: (report) => handlers.current?.onCamera(report),
          quality: setQuality,
          settled: (isSettled) => {
            element.dataset.settled = String(isSettled);
          },
          contextLost: () => {
            setStatus('lost');
          },
        },
        { quality: initial.current.quality, automaticQuality: initial.current.isAutomatic },
      );
      // The first view depends on the shape of the screen.
      instance.resize(element.clientWidth, element.clientHeight);
      setRenderer(instance);
      setStatus('ready');
    };
    start().catch((error: unknown) => {
      console.error('The 3D museum could not start.', error);
      if (!cancelled) setStatus('unsupported');
    });

    const observer = new ResizeObserver(([entry]) => {
      if (entry) instance?.resize(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(element);
    return () => {
      cancelled = true;
      observer.disconnect();
      instance?.dispose();
      setRenderer(null);
    };
  }, [canvas]);

  return {
    status,
    renderer: status === 'ready' ? renderer : null,
    quality,
    handlers,
    isAutomatic,
    chooseQuality: (choice) => {
      const level = choice === 'auto' ? detectQuality() : choice;
      setQuality(level);
      setIsAutomatic(choice === 'auto');
      renderer?.setQuality(level, choice === 'auto');
    },
  };
}
