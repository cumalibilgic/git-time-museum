import type { Point } from '../layout/geometry.ts';

export interface Pose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
}

export const EYE_HEIGHT = 1.68;
const PITCH_LIMIT = 1.05;
const LOOK_AHEAD = 2.6;

/** Yaw of a direction; zero looks along -Z and positive values turn left. */
export function yawTowards(from: Point, to: Point): number {
  return Math.atan2(from.x - to.x, from.z - to.z);
}

export function shortestAngle(from: number, to: number): number {
  const difference = (to - from) % (Math.PI * 2);
  if (difference > Math.PI) return difference - Math.PI * 2;
  if (difference < -Math.PI) return difference + Math.PI * 2;
  return difference;
}

/** Slow start and stop with constant speed in between. */
export function easeTravel(t: number, ramp = 0.28): number {
  const clamped = Math.min(1, Math.max(0, t));
  const peak = 1 / (1 - ramp);
  if (clamped < ramp) return (peak * clamped * clamped) / (2 * ramp);
  if (clamped > 1 - ramp) return 1 - (peak * (1 - clamped) ** 2) / (2 * ramp);
  return peak * (clamped - ramp / 2);
}

interface Journey {
  readonly points: readonly Point[];
  readonly lengths: readonly number[];
  readonly total: number;
  readonly duration: number;
  readonly endYaw: number;
  readonly endPitch: number;
  elapsed: number;
}

/** Position and view direction of the visitor. Knows nothing about Three.js. */
export class CameraRig {
  #pose: Pose = { x: 0, y: EYE_HEIGHT, z: 0, yaw: 0, pitch: 0 };
  #journey: Journey | null = null;

  get pose(): Pose {
    return this.#pose;
  }

  get isTravelling(): boolean {
    return this.#journey !== null;
  }

  jumpTo(pose: Pose): void {
    this.#journey = null;
    this.#pose = pose;
  }

  stop(): void {
    this.#journey = null;
  }

  moveTo(point: Point): void {
    this.#pose = { ...this.#pose, x: point.x, z: point.z };
  }

  look(yaw: number, pitch: number): void {
    const next = this.#pose.pitch + pitch;
    this.#pose = {
      ...this.#pose,
      yaw: this.#pose.yaw + yaw,
      pitch: Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, next)),
    };
  }

  travel(points: readonly Point[], endYaw: number, endPitch = 0): void {
    const lengths = [0];
    for (let i = 1; i < points.length; i += 1) {
      const a = points[i - 1] as Point;
      const b = points[i] as Point;
      lengths.push((lengths[i - 1] as number) + Math.hypot(b.x - a.x, b.z - a.z));
    }
    const total = lengths.at(-1) ?? 0;
    this.#journey = {
      points,
      lengths,
      total,
      duration: Math.min(9, Math.max(1.1, 0.7 + total / 6)),
      endYaw,
      endPitch,
      elapsed: 0,
    };
  }

  /** Advances a journey. Returns false when nothing moved. */
  advance(seconds: number): boolean {
    const journey = this.#journey;
    if (!journey) return false;
    journey.elapsed += seconds;
    const t = Math.min(1, journey.elapsed / journey.duration);
    const distance = easeTravel(t) * journey.total;
    const position = pointAt(journey, distance);

    const remaining = journey.total - distance;
    const ahead = pointAt(journey, Math.min(journey.total, distance + LOOK_AHEAD));
    const along =
      Math.hypot(ahead.x - position.x, ahead.z - position.z) > 0.05
        ? yawTowards(position, ahead)
        : journey.endYaw;
    // Turn towards the destination during the last metres of the walk.
    const arrival = journey.total < 0.5 ? 1 : Math.max(0, 1 - remaining / 3.2);
    const target = along + shortestAngle(along, journey.endYaw) * arrival * arrival * (3 - 2 * arrival);
    const follow = 1 - Math.exp(-seconds * 4.2);
    const { yaw, pitch } = this.#pose;
    const turn = shortestAngle(yaw, target) * follow;
    const tilt = (journey.endPitch * arrival - pitch) * follow;
    this.#pose = { ...position, y: EYE_HEIGHT, yaw: yaw + turn, pitch: pitch + tilt };

    if (t >= 1 && Math.abs(turn) < 0.0004 && Math.abs(tilt) < 0.0004) this.#journey = null;
    return true;
  }
}

function pointAt(journey: Journey, distance: number): Point {
  const { points, lengths } = journey;
  let low = 0;
  let high = lengths.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((lengths[middle] as number) < distance) low = middle + 1;
    else high = middle;
  }
  const b = points[low] as Point;
  if (low === 0) return { x: b.x, z: b.z };
  const a = points[low - 1] as Point;
  const from = lengths[low - 1] as number;
  const span = (lengths[low] as number) - from;
  const t = span > 0 ? (distance - from) / span : 1;
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
}
