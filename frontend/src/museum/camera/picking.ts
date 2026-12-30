import * as THREE from 'three';
import { DIMENSIONS as D } from '../layout/dimensions.ts';
import { rectFrom, type Point, type Rect } from '../layout/geometry.ts';
import type { MuseumState } from '../layout/museumState.ts';
import { slotPosition, type MuseumPlan } from '../layout/plan.ts';
import { locate } from '../layout/route.ts';

export type Pick =
  | { readonly kind: 'exhibit'; readonly exhibitId: string }
  | { readonly kind: 'hall'; readonly hallId: string }
  | { readonly kind: 'corridor'; readonly hallId: string }
  | { readonly kind: 'floor'; readonly point: Point };

function boxOf(rect: Rect, height: number): THREE.Box3 {
  return new THREE.Box3(
    new THREE.Vector3(rect.x0, 0, rect.z0),
    new THREE.Vector3(rect.x1, height, rect.z1),
  );
}

/**
 * Finds what a visitor points at. Only things in the room of the visitor can be
 * hit, so nothing is selected through a wall.
 */
export function pick(ray: THREE.Ray, plan: MuseumPlan, state: MuseumState): Pick | null {
  const place = locate(plan, { x: ray.origin.x, z: ray.origin.z });
  const current = place ? state.halls.get(place.hallId) : undefined;
  if (!place || !current) return null;
  const { hall } = current;

  const candidates: { box: THREE.Box3; pick: Pick }[] = [];
  const half = D.doorWidth / 2;
  if (place.inCorridor) {
    const wall = D.corridorWidth / 2;
    for (const door of hall.doors) {
      if (!current.openDoors.includes(door.hallId)) continue;
      const near = door.side * wall;
      candidates.push({
        box: boxOf(rectFrom(hall.frame, near, near + door.side * 0.6, door.depth - half, door.depth + half), 3.9),
        pick: { kind: 'hall', hallId: door.hallId },
      });
    }
    candidates.push({
      box: boxOf(rectFrom(hall.frame, -half, half, hall.depth, hall.depth + D.wallThickness), 3.9),
      pick: { kind: 'hall', hallId: hall.id },
    });
  } else {
    for (const exhibit of current.exhibits) {
      const { side, depth } = slotPosition(hall, exhibit.slot);
      const reach = side - Math.sign(side) * D.exhibitDepth;
      candidates.push({
        box: boxOf(rectFrom(hall.frame, side, reach, depth - 1, depth + 1), 2.75),
        pick: { kind: 'exhibit', exhibitId: exhibit.id },
      });
    }
    if (hall.parentId !== null) {
      candidates.push({
        box: boxOf(rectFrom(hall.frame, -half, half, -0.6, 0), 3.9),
        pick: { kind: 'hall', hallId: hall.parentId },
      });
    }
    if (current.corridorEnd !== null) {
      candidates.push({
        box: boxOf(rectFrom(hall.frame, -half, half, hall.depth, hall.depth + 0.6), 3.9),
        pick: { kind: 'corridor', hallId: hall.id },
      });
    }
  }

  const hit = new THREE.Vector3();
  let best: Pick | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const candidate of candidates) {
    if (!ray.intersectBox(candidate.box, hit)) continue;
    const distance = hit.distanceTo(ray.origin);
    if (distance < bestDistance) {
      best = candidate.pick;
      bestDistance = distance;
    }
  }
  const floor = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit);
  if (floor && floor.distanceTo(ray.origin) < Math.min(bestDistance, 40)) {
    return { kind: 'floor', point: { x: floor.x, z: floor.z } };
  }
  return best;
}
