import { DIMENSIONS as D } from '../layout/dimensions.ts';
import { toWorld, yawOf, type Point } from '../layout/geometry.ts';
import type { Exhibit } from '../layout/museumState.ts';
import { slotPosition, type Hall } from '../layout/plan.ts';
import { EYE_HEIGHT, yawTowards, type Pose } from './cameraRig.ts';

/** Opening view of a hall, a few steps behind its entrance. */
export function hallPose(hall: Hall, isPortrait = false): Pose {
  const isAtrium = hall.parentId === null;
  if (isPortrait) {
    // An upright screen is too narrow for both walls, so it shows one of them.
    const point = isAtrium ? toWorld(hall.frame, -3.4, 5.5) : toWorld(hall.frame, -0.7, 0.6);
    return {
      ...point,
      y: EYE_HEIGHT,
      yaw: yawOf(hall.frame.heading) - (isAtrium ? 0.86 : 0.6),
      pitch: -0.04,
    };
  }
  const point = toWorld(hall.frame, isAtrium ? 1.4 : 0, isAtrium ? 1 : 0.6);
  return {
    ...point,
    y: EYE_HEIGHT,
    yaw: yawOf(hall.frame.heading) + (isAtrium ? 0.05 : 0),
    pitch: isAtrium ? 0.07 : 0,
  };
}

/** Place in front of an exhibit from which it fills the view, optionally from an angle. */
export function exhibitPose(hall: Hall, exhibit: Exhibit, distance = 4.1, turn = 0): Pose {
  const { side, depth } = slotPosition(hall, exhibit.slot);
  // A small turn shows the depth of the exhibit instead of a flat front.
  const standing = toWorld(
    hall.frame,
    side - Math.sign(side) * distance * Math.cos(turn),
    depth - distance * Math.sin(turn),
  );
  const wall = toWorld(hall.frame, side, depth);
  return { ...standing, y: EYE_HEIGHT, yaw: yawTowards(standing, wall), pitch: -0.075 };
}

/**
 * View from above that shows all open halls. `free` is the share of the picture
 * that no panel covers.
 */
export function overviewPose(
  bounds: { x0: number; z0: number; x1: number; z1: number },
  fov: number,
  aspect: number,
  turn = 0,
  free: { readonly width: number; readonly height: number } = { width: 1, height: 1 },
): Pose {
  const center: Point = { x: (bounds.x0 + bounds.x1) / 2, z: (bounds.z0 + bounds.z1) / 2 };
  const radius = Math.max(20, Math.hypot(bounds.x1 - bounds.x0, bounds.z1 - bounds.z0) / 2);
  const half = Math.tan((fov * Math.PI) / 360);
  const vertical = Math.atan(half * free.height);
  const horizontal = Math.atan(half * aspect * free.width);
  const distance = (radius * 0.98) / Math.sin(Math.min(vertical * 1.25, horizontal));
  const pitch = -0.92;
  const yaw = -0.5 + turn;
  const flat = Math.cos(pitch) * distance;
  return {
    x: center.x + Math.sin(yaw) * flat,
    y: -Math.sin(pitch) * distance,
    z: center.z + Math.cos(yaw) * flat,
    yaw,
    pitch,
  };
}

/** Pose inside a hall in its own coordinates, used by scripted shots. */
export function localPose(
  hall: Hall,
  side: number,
  depth: number,
  height: number,
  yaw: number,
  pitch: number,
): Pose {
  const limit = hall.width / 2 - D.exhibitDepth - 0.4;
  const point = toWorld(hall.frame, Math.max(-limit, Math.min(limit, side)), depth);
  return { ...point, y: height, yaw: yawOf(hall.frame.heading) + yaw, pitch };
}
