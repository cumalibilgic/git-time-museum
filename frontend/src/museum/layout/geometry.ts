/** Plan geometry. All lengths are metres; the floor plan lives in the XZ plane. */

export interface Point {
  readonly x: number;
  readonly z: number;
}

export interface Rect {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
}

/** 0 = -Z, 1 = +X, 2 = +Z, 3 = -X; clockwise when seen from above. */
export type Heading = 0 | 1 | 2 | 3;

const FORWARD: readonly Point[] = [
  { x: 0, z: -1 },
  { x: 1, z: 0 },
  { x: 0, z: 1 },
  { x: -1, z: 0 },
];

export function turn(heading: Heading, quarters: number): Heading {
  return (((heading + quarters) % 4) + 4) % 4 as Heading;
}

export function forwardOf(heading: Heading): Point {
  return FORWARD[heading] as Point;
}

/** Rotation around Y that turns the -Z axis towards `heading`. */
export function yawOf(heading: Heading): number {
  return (-heading * Math.PI) / 2;
}

/** A local frame: `side` grows to the right, `depth` grows forward. */
export interface Frame {
  readonly origin: Point;
  readonly heading: Heading;
}

export function toWorld(frame: Frame, side: number, depth: number): Point {
  const forward = forwardOf(frame.heading);
  const right = forwardOf(turn(frame.heading, 1));
  return {
    x: frame.origin.x + right.x * side + forward.x * depth,
    z: frame.origin.z + right.z * side + forward.z * depth,
  };
}

export function toLocal(frame: Frame, point: Point): { side: number; depth: number } {
  const forward = forwardOf(frame.heading);
  const right = forwardOf(turn(frame.heading, 1));
  const x = point.x - frame.origin.x;
  const z = point.z - frame.origin.z;
  return { side: x * right.x + z * right.z, depth: x * forward.x + z * forward.z };
}

export function rectFrom(
  frame: Frame,
  sideFrom: number,
  sideTo: number,
  depthFrom: number,
  depthTo: number,
): Rect {
  const a = toWorld(frame, sideFrom, depthFrom);
  const b = toWorld(frame, sideTo, depthTo);
  return {
    x0: Math.min(a.x, b.x),
    z0: Math.min(a.z, b.z),
    x1: Math.max(a.x, b.x),
    z1: Math.max(a.z, b.z),
  };
}

export function contains(rect: Rect, point: Point, tolerance = 0): boolean {
  return (
    point.x >= rect.x0 - tolerance &&
    point.x <= rect.x1 + tolerance &&
    point.z >= rect.z0 - tolerance &&
    point.z <= rect.z1 + tolerance
  );
}

export function overlaps(a: Rect, b: Rect, tolerance = 1e-6): boolean {
  return (
    a.x0 < b.x1 - tolerance &&
    b.x0 < a.x1 - tolerance &&
    a.z0 < b.z1 - tolerance &&
    b.z0 < a.z1 - tolerance
  );
}

export function unite(rects: readonly Rect[]): Rect {
  return {
    x0: Math.min(...rects.map((rect) => rect.x0)),
    z0: Math.min(...rects.map((rect) => rect.z0)),
    x1: Math.max(...rects.map((rect) => rect.x1)),
    z1: Math.max(...rects.map((rect) => rect.z1)),
  };
}
