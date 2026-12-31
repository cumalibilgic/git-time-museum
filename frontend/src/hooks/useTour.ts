import { useCallback, useEffect, useRef, useState } from 'react';
import type { MuseumModel } from '../data/museumModel.ts';
import type { MuseumRenderer } from '../museum/MuseumRenderer.ts';
import { drawCaption } from '../museum/export/caption.ts';
import { downloadBlob, safeFileName } from '../museum/export/download.ts';
import { CanvasRecorder, findVideoFormat } from '../museum/export/recorder.ts';
import type { QualityLevel } from '../museum/quality.ts';
import { STONE_THEME } from '../museum/theme.ts';
import { TourPlayer } from '../museum/tour/tourPlayer.ts';
import { createTour, FULL_TOUR, SHORT_TOUR, type TourShot } from '../museum/tour/tourScript.ts';
import { formatDate } from '../timeline/format.ts';

export type TourState =
  | { readonly mode: 'idle' }
  | {
      readonly mode: 'tour' | 'recording';
      readonly shot: TourShot | null;
      readonly shotNumber: number;
      readonly shots: number;
      readonly isPaused: boolean;
    };

interface TourOptions {
  readonly model: MuseumModel;
  readonly renderer: MuseumRenderer | null;
  readonly reducedMotion: boolean;
  readonly privateNames: boolean;
  readonly quality: QualityLevel;
  readonly onCommit: (index: number) => void;
}

export interface Tour {
  readonly state: TourState;
  start(): void;
  record(): void;
  togglePause(): void;
  stop(): void;
  readonly recordingError: unknown;
  clearError(): void;
  /** Receives the composed video frames while recording. */
  readonly previewCanvas: HTMLCanvasElement | null;
}

/** A larger video is recorded only where it does not cost frames. */
const VIDEO = {
  low: { width: 1280, height: 720, bitsPerSecond: 8_000_000 },
  medium: { width: 1280, height: 720, bitsPerSecond: 10_000_000 },
  high: { width: 1920, height: 1080, bitsPerSecond: 18_000_000 },
} as const;

export function useTour({ model, renderer, reducedMotion, privateNames, quality, onCommit }: TourOptions): Tour {
  const [state, setState] = useState<TourState>({ mode: 'idle' });
  const [recordingError, setRecordingError] = useState<unknown>(null);
  const [previewCanvas, setPreviewCanvas] = useState<HTMLCanvasElement | null>(null);
  const player = useRef<TourPlayer | null>(null);
  const recorder = useRef<CanvasRecorder | null>(null);

  const release = useCallback(() => {
    player.current?.pause();
    player.current = null;
    recorder.current?.cancel();
    recorder.current = null;
    setPreviewCanvas(null);
    setState({ mode: 'idle' });
    renderer?.setRecorder(null);
    renderer?.endShots();
  }, [renderer]);

  // Leaving the museum must not keep a tour or a recording alive.
  useEffect(
    () => () => {
      if (!player.current) return;
      player.current.pause();
      recorder.current?.cancel();
      renderer?.setRecorder(null);
      player.current = null;
      recorder.current = null;
    },
    [renderer],
  );

  const run = (mode: 'tour' | 'recording', shots: TourShot[], onShot: (shot: TourShot) => void, onFinish: () => void): void => {
    if (!renderer || shots.length === 0) return;
    setState({ mode, shot: null, shotNumber: 0, shots: shots.length, isPaused: false });
    player.current = new TourPlayer(
      renderer,
      shots,
      {
        onCommit,
        onShot: (shot, index) => {
          onShot(shot);
          setState({ mode, shot, shotNumber: index + 1, shots: shots.length, isPaused: false });
        },
        onFinish,
      },
      { still: reducedMotion },
    );
    player.current.play();
  };

  const record = (): void => {
    const format = findVideoFormat();
    if (!renderer || !format) return;
    setRecordingError(null);
    const { width, height, bitsPerSecond } = VIDEO[quality];
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      setRecordingError(new Error('The browser could not prepare the video.'));
      return;
    }
    const shots = createTour(model.plan, model.timeline, SHORT_TOUR);
    let current: TourShot | null = null;
    try {
      const recording = new CanvasRecorder(canvas, format, bitsPerSecond);
      recorder.current = recording;
      renderer.setRecorder({
        width,
        height,
        onFrame: (source) => {
          context.drawImage(source, 0, 0, width, height);
          if (!current) return;
          const commit = model.history.commits[current.card.commitIndex];
          const isEnd = current.camera === null;
          const name = privateNames ? 'Private repository' : model.history.name;
          const subject = privateNames ? `Commit ${current.commitIndex + 1}` : (commit?.subject ?? '');
          drawCaption(context, STONE_THEME, {
            eyebrow: current.card.eyebrow,
            title: isEnd || current.commitIndex === 0 ? name : subject,
            lines: [
              [formatDate(commit?.committedAt ?? ''), ...current.card.facts].join('  ·  '),
            ],
            progress: (current.commitIndex + 1) / model.timeline.length,
          });
        },
      });
      recording.start();
      setPreviewCanvas(canvas);
      run(
        'recording',
        shots,
        (shot) => {
          current = shot;
        },
        () => {
          recording
            .finish()
            .then((blob) => {
              const base = privateNames ? 'museum' : safeFileName(model.history.name);
              downloadBlob(blob, `${base}-tour.${format.extension}`);
            })
            .catch(setRecordingError)
            .finally(release);
        },
      );
    } catch (error) {
      release();
      setRecordingError(error);
    }
  };

  return {
    state,
    start: () => {
      run('tour', createTour(model.plan, model.timeline, FULL_TOUR), () => undefined, release);
    },
    record,
    togglePause: () => {
      if (state.mode !== 'tour') return;
      if (state.isPaused) player.current?.play();
      else player.current?.pause();
      setState({ ...state, isPaused: !state.isPaused });
    },
    stop: release,
    recordingError,
    clearError: () => {
      setRecordingError(null);
    },
    previewCanvas,
  };
}
