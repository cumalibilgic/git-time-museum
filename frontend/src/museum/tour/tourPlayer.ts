import { shortestAngle, type Pose } from '../camera/cameraRig.ts';
import type { TourShot } from './tourScript.ts';

/** The part of the renderer a tour needs. */
export interface TourStage {
  setShot(pose: Pose | { readonly overviewTurn: number }, light: number): void;
}

export interface TourCallbacks {
  onShot(shot: TourShot, index: number): void;
  onCommit(index: number): void;
  onFinish(): void;
}

const FADE_SECONDS = 0.4;
const REVEAL = 0.28;

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (t: number): number => t * t * (3 - 2 * t);

export function poseDuring(shot: TourShot, progress: number, still: boolean) {
  const t = still ? 0.6 : mix(progress, smooth(progress), 0.6);
  if (!shot.camera) return { overviewTurn: still ? 0 : mix(-0.16, 0.2, t) };
  const { from, to } = shot.camera;
  return {
    x: mix(from.x, to.x, t),
    y: mix(from.y, to.y, t),
    z: mix(from.z, to.z, t),
    yaw: from.yaw + shortestAngle(from.yaw, to.yaw) * t,
    pitch: mix(from.pitch, to.pitch, t),
  };
}

/** Fades at both ends, so that cuts between halls are never abrupt. */
export function lightDuring(shot: TourShot, elapsed: number): number {
  const edge = Math.min(elapsed, shot.seconds - elapsed) / FADE_SECONDS;
  return smooth(Math.min(1, Math.max(0, edge)));
}

export class TourPlayer {
  readonly #stage: TourStage;
  readonly #shots: readonly TourShot[];
  readonly #callbacks: TourCallbacks;
  readonly #still: boolean;
  #index = -1;
  #elapsed = 0;
  #revealed = false;
  #frame = 0;
  #last = 0;

  constructor(
    stage: TourStage,
    shots: readonly TourShot[],
    callbacks: TourCallbacks,
    options: { still: boolean },
  ) {
    this.#stage = stage;
    this.#shots = shots;
    this.#callbacks = callbacks;
    this.#still = options.still;
  }

  play(): void {
    if (this.#frame !== 0) return;
    if (this.#index < 0) this.#enter(0);
    this.#last = performance.now();
    this.#frame = requestAnimationFrame(this.#tick);
  }

  pause(): void {
    if (this.#frame === 0) return;
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
  }

  readonly #tick = (time: number): void => {
    const seconds = Math.max(0, time - this.#last) / 1000;
    this.#last = time;
    this.#frame = requestAnimationFrame(this.#tick);
    // A hidden tab pauses animation frames; do not skip the shots it missed.
    this.advance(Math.min(seconds, 0.5));
  };

  /** Moves the tour forward; also used directly by tests. */
  advance(seconds: number): void {
    if (this.#index < 0) this.#enter(0);
    this.#elapsed += seconds;
    let shot = this.#shots[this.#index];
    if (shot && this.#elapsed >= shot.seconds) {
      if (!this.#revealed) this.#callbacks.onCommit(shot.commitIndex);
      if (this.#index + 1 >= this.#shots.length) {
        this.pause();
        this.#callbacks.onFinish();
        return;
      }
      this.#enter(this.#index + 1);
      shot = this.#shots[this.#index];
    }
    if (!shot) return;
    const progress = this.#elapsed / shot.seconds;
    if (!this.#revealed && progress >= REVEAL) {
      this.#revealed = true;
      this.#callbacks.onCommit(shot.commitIndex);
    }
    this.#stage.setShot(poseDuring(shot, progress, this.#still), lightDuring(shot, this.#elapsed));
  }

  #enter(index: number): void {
    const shot = this.#shots[index];
    if (!shot) return;
    this.#index = index;
    this.#elapsed = 0;
    this.#revealed = shot.startCommit === shot.commitIndex;
    this.#callbacks.onCommit(shot.startCommit);
    this.#callbacks.onShot(shot, index);
  }
}
