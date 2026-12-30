import { DIMENSIONS as D } from './dimensions.ts';
import { contains, toLocal, toWorld, type Point } from './geometry.ts';
import type { Hall, MuseumPlan } from './plan.ts';

const ENTRY = 1.6;

function ancestors(plan: MuseumPlan, id: string): string[] {
  const chain: string[] = [];
  let current: string | null = id;
  while (current !== null) {
    chain.push(current);
    current = plan.halls.get(current)?.parentId ?? null;
  }
  return chain;
}

function hallOf(plan: MuseumPlan, id: string): Hall {
  const hall = plan.halls.get(id);
  if (!hall) throw new Error(`Unknown hall: ${id}`);
  return hall;
}

const inside = (hall: Hall): Point => toWorld(hall.frame, 0, ENTRY);
const beforeExit = (hall: Hall): Point => toWorld(hall.frame, 0, hall.depth - ENTRY);

function atDoor(parent: Hall, childId: string): Point {
  const door = parent.doors.find((candidate) => candidate.hallId === childId);
  return toWorld(parent.frame, 0, door?.depth ?? parent.depth);
}

/** The hall or the corridor behind it that contains a point. */
export function locate(
  plan: MuseumPlan,
  point: Point,
): { hallId: string; inCorridor: boolean } | null {
  for (const hall of plan.halls.values()) {
    if (contains(hall.rect, point, D.wallThickness / 2)) {
      return { hallId: hall.id, inCorridor: false };
    }
    if (hall.corridorRect && contains(hall.corridorRect, point, D.wallThickness / 2)) {
      return { hallId: hall.id, inCorridor: true };
    }
  }
  return null;
}

/**
 * Walking route through real doors and corridors. Consecutive points always lie
 * on one straight, unobstructed line.
 */
export function findRoute(plan: MuseumPlan, start: Point, targetId: string): Point[] {
  const place = locate(plan, start) ?? { hallId: plan.atriumId, inCorridor: false };
  const target = hallOf(plan, targetId);
  const origin = hallOf(plan, place.hallId);
  const points: Point[] = [start];
  if (place.hallId === targetId && !place.inCorridor) return points;

  // Step onto the centre line first, so that corners are never cut.
  points.push(toWorld(origin.frame, 0, toLocal(origin.frame, start).depth));

  const up = ancestors(plan, place.hallId);
  const down = ancestors(plan, targetId);
  const shared = up.find((id) => down.includes(id)) as string;
  let inCorridor = place.inCorridor;

  for (const id of up) {
    if (id === shared) break;
    const hall = hallOf(plan, id);
    const parent = hallOf(plan, hall.parentId as string);
    if (inCorridor) points.push(beforeExit(hall));
    points.push(inside(hall), atDoor(parent, id));
    inCorridor = true;
  }

  if (shared === targetId) {
    points.push(beforeExit(target));
    return simplify(points);
  }
  const descent = down.slice(0, down.indexOf(shared)).reverse();
  for (const id of descent) {
    const hall = hallOf(plan, id);
    const parent = hallOf(plan, hall.parentId as string);
    if (!inCorridor) points.push(beforeExit(parent));
    points.push(atDoor(parent, id), inside(hall));
    inCorridor = false;
  }
  return simplify(points);
}

function simplify(points: readonly Point[]): Point[] {
  const result: Point[] = [];
  for (const point of points) {
    const last = result.at(-1);
    if (last && Math.hypot(point.x - last.x, point.z - last.z) < 0.05) continue;
    const before = result.at(-2);
    if (last && before) {
      const cross =
        (last.x - before.x) * (point.z - last.z) - (last.z - before.z) * (point.x - last.x);
      const dot =
        (last.x - before.x) * (point.x - last.x) + (last.z - before.z) * (point.z - last.z);
      if (Math.abs(cross) < 1e-6 && dot > 0) result.pop();
    }
    result.push(point);
  }
  return result;
}

/** Replaces right-angled corners with short curves and samples the whole path. */
export function smoothRoute(points: readonly Point[], radius = 1.7, spacing = 0.25): Point[] {
  const first = points[0];
  if (!first || points.length < 2) return [...points];
  const samples: Point[] = [first];
  const line = (to: Point): void => {
    const from = samples.at(-1) as Point;
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const count = Math.max(1, Math.ceil(length / spacing));
    for (let i = 1; i <= count; i += 1) {
      const t = i / count;
      samples.push({ x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t });
    }
  };
  for (let i = 1; i < points.length - 1; i += 1) {
    const before = points[i - 1] as Point;
    const corner = points[i] as Point;
    const after = points[i + 1] as Point;
    const inLength = Math.hypot(corner.x - before.x, corner.z - before.z);
    const outLength = Math.hypot(after.x - corner.x, after.z - corner.z);
    const cut = Math.min(radius, inLength / 2, outLength / 2);
    const a = {
      x: corner.x + ((before.x - corner.x) * cut) / inLength,
      z: corner.z + ((before.z - corner.z) * cut) / inLength,
    };
    const b = {
      x: corner.x + ((after.x - corner.x) * cut) / outLength,
      z: corner.z + ((after.z - corner.z) * cut) / outLength,
    };
    line(a);
    const count = Math.max(2, Math.ceil((cut * 2) / spacing));
    for (let step = 1; step <= count; step += 1) {
      const t = step / count;
      const s = 1 - t;
      samples.push({
        x: s * s * a.x + 2 * s * t * corner.x + t * t * b.x,
        z: s * s * a.z + 2 * s * t * corner.z + t * t * b.z,
      });
    }
  }
  line(points.at(-1) as Point);
  return samples;
}
