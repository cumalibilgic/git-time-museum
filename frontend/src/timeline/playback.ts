export const PLAYBACK_SPEEDS = [0.5, 1, 2, 4] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

/** Time one commit stays on screen at normal speed. */
export const PLAYBACK_INTERVAL_MS = 1800;

/** The following commit, or null when the end is reached. */
export function nextPlaybackStep(index: number, length: number): number | null {
  return index + 1 < length ? index + 1 : null;
}
