import { useEffect, useState } from 'react';
import { nextPlaybackStep, PLAYBACK_INTERVAL_MS, type PlaybackSpeed } from '../timeline/playback.ts';

export interface Playback {
  readonly isPlaying: boolean;
  readonly speed: PlaybackSpeed;
  setSpeed(speed: PlaybackSpeed): void;
  toggle(): void;
  pause(): void;
}

/** Steps through the commits one by one; no commit is ever skipped. */
export function usePlayback(
  index: number,
  length: number,
  setIndex: (index: number) => void,
): Playback {
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const next = nextPlaybackStep(index, length);
    const timer = setTimeout(
      () => {
        if (next === null) setIsPlaying(false);
        else setIndex(next);
      },
      next === null ? 0 : PLAYBACK_INTERVAL_MS / speed,
    );
    return () => {
      clearTimeout(timer);
    };
  }, [isPlaying, index, length, speed, setIndex]);

  return {
    isPlaying,
    speed,
    setSpeed,
    toggle: () => {
      // Pressing play at the end starts over.
      if (!isPlaying && index >= length - 1) setIndex(0);
      setIsPlaying(!isPlaying);
    },
    pause: () => {
      setIsPlaying(false);
    },
  };
}
