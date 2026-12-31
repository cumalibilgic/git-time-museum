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
const LOOK_AHEAD = 3;
/** Stiffness of the critically damped turn of the head, per second. */
const TURN_RATE = 5.6;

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

/**
 * Slow start and stop with constant speed in between. The speed itself changes
 * smoothly, so neither the start nor the stop is felt as a jolt.
 */
export function easeTravel(t: number, ramp = 0.34): number {
  const clamped = Math.min(1, Math.max(0, t));
  const peak = 1 / (1 - ramp);
  // Distance covered while the speed follows a smoothstep from zero to its peak.
  const during = (part: number): number => peak * ramp * (part ** 3 - part ** 4 / 2);
  if (clamped < ramp) return during(clamped / ramp);
  if (clamped > 1 - ramp) return 1 - during((1 - clamped) / ramp);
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
  #yawSpeed = 0;
  #pitchSpeed = 0;

  get pose(): Pose {
    return this.#pose;
  }

  get isTravelling(): boolean {
    return this.#journey !== null;
  }

  jumpTo(pose: Pose): void {
    this.stop();
    this.#pose = pose;
  }

  stop(): void {
    this.#journey = null;
    this.#yawSpeed = this.#pitchSpeed = 0;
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
      duration: Math.min(12, Math.max(1.3, 0.9 + total / 5.4)),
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
    const { yaw, pitch } = this.#pose;
    const turn = shortestAngle(yaw, target);
    const tilt = journey.endPitch * arrival - pitch;
    if (t >= 1 && Math.abs(turn) < 0.002 && Math.abs(this.#yawSpeed) < 0.01 && Math.abs(tilt) < 0.002) {
      this.jumpTo({ ...position, y: EYE_HEIGHT, yaw: journey.endYaw, pitch: journey.endPitch });
      return true;
    }
    const nextYaw = follow(turn, this.#yawSpeed, seconds);
    const nextPitch = follow(tilt, this.#pitchSpeed, seconds);
    this.#yawSpeed = nextYaw.speed;
    this.#pitchSpeed = nextPitch.speed;
    this.#pose = { ...position, y: EYE_HEIGHT, yaw: yaw + nextYaw.step, pitch: pitch + nextPitch.step };
    return true;
  }
}

/**
 * One exact step of a critically damped spring: it speeds up and slows down, never
 * overshoots, and behaves the same at every frame rate.
 */
function follow(difference: number, speed: number, seconds: number): { step: number; speed: number } {
  const decay = Math.exp(-TURN_RATE * seconds);
  const drive = speed - TURN_RATE * difference;
  const left = (-difference + drive * seconds) * decay;
  return { step: difference + left, speed: (speed - TURN_RATE * drive * seconds) * decay };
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
