import { DIMENSIONS as D } from './dimensions.ts';
import { contains, rectFrom, type Point, type Rect } from './geometry.ts';
import type { MuseumState } from './museumState.ts';

const BODY = 0.45;

/** Floor areas a visitor can stand on, already reduced by the body radius. */
export function walkableAreas(state: MuseumState): Rect[] {
  const areas: Rect[] = [];
  const door = D.doorWidth / 2 - BODY;
  for (const { hall, openDepth, corridorEnd, exhibits, departed } of state.halls.values()) {
    const hasExhibits = exhibits.length > 0 || departed.length > 0;
    const half = hall.width / 2 - (hasExhibits ? D.exhibitDepth : 0) - BODY;
    areas.push(rectFrom(hall.frame, -half, half, BODY, openDepth - BODY));
    if (hall.parentId !== null) {
      // The doorway reaches into the corridor of the parent hall.
      areas.push(rectFrom(hall.frame, -door, door, -D.wallThickness - BODY * 2, BODY * 2));
    }
    if (corridorEnd !== null) {
      const start = hall.depth + D.wallThickness;
      const side = D.corridorWidth / 2 - BODY;
      areas.push(rectFrom(hall.frame, -side, side, start + BODY, corridorEnd - BODY));
      areas.push(rectFrom(hall.frame, -door, door, hall.depth - BODY * 2, start + BODY * 2));
    }
  }
  return areas;
}

export function isWalkable(areas: readonly Rect[], point: Point): boolean {
  return areas.some((area) => contains(area, point, 1e-6));
}

/** Moves a visitor and slides along walls instead of passing through them. */
export function moveWithin(
  areas: readonly Rect[],
  from: Point,
  delta: Point,
  maxStep = 0.2,
): Point {
  // A visitor can stand outside after the timeline closed a hall: bring them back.
  if (!isWalkable(areas, from)) return nearestWalkable(areas, from);
  const steps = Math.max(1, Math.ceil(Math.hypot(delta.x, delta.z) / maxStep));
  let position = from;
  for (let step = 0; step < steps; step += 1) {
    const x = position.x + delta.x / steps;
    const z = position.z + delta.z / steps;
    if (isWalkable(areas, { x, z })) position = { x, z };
    else if (isWalkable(areas, { x, z: position.z })) position = { x, z: position.z };
    else if (isWalkable(areas, { x: position.x, z })) position = { x: position.x, z };
    else break;
  }
  return position;
}

export function nearestWalkable(areas: readonly Rect[], point: Point): Point {
  let best = point;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const area of areas) {
    const candidate = {
      x: Math.min(area.x1, Math.max(area.x0, point.x)),
      z: Math.min(area.z1, Math.max(area.z0, point.z)),
    };
    const distance = Math.hypot(candidate.x - point.x, candidate.z - point.z);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}
