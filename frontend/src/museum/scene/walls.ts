import type { MaterialKey } from '../materials/materialLibrary.ts';
import type { GeometryBatch, Shade, Vector } from './geometryBatch.ts';

export interface RoomBox {
  readonly x0: number;
  readonly x1: number;
  readonly z0: number;
  readonly z1: number;
  readonly height: number;
}

type Axis = 'x' | 'y' | 'z';

const occlusion = (distance: number, strength: number, reach: number): number =>
  1 - strength * Math.exp(-Math.max(0, distance) / reach);

/** Darkens a surface towards the edges it shares with the rest of the room. */
export function roomShade(room: RoomBox, own: Axis, base = 1): Shade {
  return (x, y, z) => {
    let value = base;
    if (own !== 'x') value *= occlusion(x - room.x0, 0.34, 0.55) * occlusion(room.x1 - x, 0.34, 0.55);
    if (own !== 'y') value *= occlusion(y, 0.4, 0.42) * occlusion(room.height - y, 0.3, 0.6);
    if (own !== 'z') value *= occlusion(z - room.z0, 0.34, 0.55) * occlusion(room.z1 - z, 0.34, 0.55);
    return value;
  };
}

/** Denser subdivision near both ends, where the shading changes quickly. */
export function edgeStops(length: number): number[] {
  const near = [0, 0.12, 0.35, 0.8, 1.6].filter((distance) => distance < length / 2);
  const stops = [...near, ...near.map((distance) => length - distance).reverse()];
  return stops.map((distance) => distance / length);
}

export interface Opening {
  /** Centre, measured from the start of the wall. */
  readonly at: number;
  readonly width: number;
  readonly height: number;
}

export interface WallOptions {
  readonly material: MaterialKey;
  readonly start: readonly [number, number];
  /** Unit direction in the XZ plane; the visible side is `direction × up`. */
  readonly direction: readonly [number, number];
  readonly length: number;
  readonly height: number;
  readonly openings?: readonly Opening[];
  readonly shade: Shade;
}

/** A wall whose doors are real gaps in the geometry. */
export function addWall(batch: GeometryBatch, options: WallOptions): void {
  const { material, start, direction, length, height, shade } = options;
  const [dx, dz] = direction;
  const piece = (from: number, to: number, bottom: number, top: number): void => {
    if (to - from < 1e-4 || top - bottom < 1e-4) return;
    const origin: Vector = [start[0] + dx * from, bottom, start[1] + dz * from];
    const u: Vector = [dx * (to - from), 0, dz * (to - from)];
    batch.panel(
      material,
      origin,
      u,
      [0, top - bottom, 0],
      shade,
      edgeStops(to - from),
      edgeStops(top - bottom),
    );
  };
  let cursor = 0;
  for (const opening of [...(options.openings ?? [])].sort((a, b) => a.at - b.at)) {
    const from = opening.at - opening.width / 2;
    const to = opening.at + opening.width / 2;
    piece(cursor, from, 0, height);
    piece(from, to, opening.height, height);
    cursor = to;
  }
  piece(cursor, length, 0, height);
}

export interface OutsideOptions {
  /** Doors at the entrance, at the far end and in the side walls. */
  readonly front?: readonly Opening[];
  readonly back?: readonly Opening[];
  readonly left?: readonly Opening[];
  readonly right?: readonly Opening[];
}

/**
 * Outer faces and the cut edge of the walls. Only the view from above shows
 * them; inside the building every wall is a single surface.
 */
export function addOutside(batch: GeometryBatch, room: RoomBox, thickness: number, doors: OutsideOptions): void {
  const { x0, x1, z0, z1, height } = room;
  const t = thickness;
  const shade: Shade = (_x, y) => 0.72 + 0.28 * Math.min(1, y / height);
  const wall = (
    start: readonly [number, number],
    direction: readonly [number, number],
    length: number,
    openings: readonly Opening[] = [],
  ): void => {
    addWall(batch, { material: 'concrete', start, direction, length, height, openings, shade });
  };
  const moved = (openings: readonly Opening[] = [], length: number): Opening[] =>
    openings.map((opening) => ({ ...opening, at: length + t - opening.at }));
  const width = x1 - x0;
  const depth = z1 - z0;
  wall([x0 - t, z0 - t], [0, 1], depth + t * 2, moved(doors.left, depth));
  wall([x1 + t, z1 + t], [0, -1], depth + t * 2, moved(doors.right, depth));
  wall([x1 + t, z0 - t], [-1, 0], width + t * 2, moved(doors.back, width));
  wall([x0 - t, z1 + t], [1, 0], width + t * 2, moved(doors.front, width));

  const top = (ax: number, bx: number, az: number, bz: number): void => {
    batch.panel('cut', [ax, height, bz], [bx - ax, 0, 0], [0, 0, az - bz]);
  };
  top(x0 - t, x0, z0 - t, z1 + t);
  top(x1, x1 + t, z0 - t, z1 + t);
  top(x0, x1, z0 - t, z0);
  top(x0, x1, z1, z1 + t);
}
