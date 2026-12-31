import type * as THREE from 'three';
import { DIMENSIONS as D } from '../layout/dimensions.ts';
import type { HallState } from '../layout/museumState.ts';
import type { MaterialKey, MaterialLibrary } from '../materials/materialLibrary.ts';
import type { MuseumTheme } from '../theme.ts';
import { GeometryBatch } from './geometryBatch.ts';
import type { MuseumTexts } from './museumScene.ts';
import { Sign } from './signs.ts';
import {
  addOutside,
  addWall,
  edgeStops,
  roomShade,
  type Opening,
  type RoomBox,
} from './walls.ts';

export interface RoomShell {
  readonly structure: THREE.Group;
  /** Hidden in the overview, which looks into the building from above. */
  readonly ceiling: THREE.Group;
  /** Outer walls, shown in the overview only. */
  readonly outside: THREE.Group;
}

const LAYLIGHT = 3.2;
const DOOR: Omit<Opening, 'at'> = { width: D.doorWidth, height: D.doorHeight };
const castsShadow = (key: MaterialKey): boolean =>
  key !== 'gap' && key !== 'laylight' && key !== 'sky' && key !== 'floor' && key !== 'lamp' && key !== 'accent';

/** Bronze lining of a doorway with a slim outer frame and a stone threshold. */
function addPortal(batch: GeometryBatch, from: number, to: number): void {
  const half = D.doorWidth / 2;
  const top = D.doorHeight;
  const z0 = Math.min(from, to);
  const z1 = Math.max(from, to);
  const lining = 0.05;
  batch.box('metal', [-half - lining, 0, z0 - 0.02], [-half, top + lining, z1 + 0.02]);
  batch.box('metal', [half, 0, z0 - 0.02], [half + lining, top + lining, z1 + 0.02]);
  batch.box('metal', [-half, top, z0 - 0.02], [half, top + lining, z1 + 0.02]);
  for (const [a, b] of [[z0 - 0.09, z0 + 0.01], [z1 - 0.01, z1 + 0.09]] as const) {
    const outer = half + 0.16;
    batch.box('metal', [-outer, 0, a], [-half - 0.03, top + 0.16, b]);
    batch.box('metal', [half + 0.03, 0, a], [outer, top + 0.16, b]);
    batch.box('metal', [-half - 0.03, top + 0.03, a], [half + 0.03, top + 0.16, b]);
  }
  const middle = (z0 + z1) / 2;
  batch.box('accent', [-half, top - 0.01, middle - 0.012], [half, top + 0.002, middle + 0.012]);
  batch.panel('floor', [-half, 0, z1], [half * 2, 0, 0], [0, 0, z0 - z1], () => 0.66);
}

/** Dark shadow gaps where walls meet the floor and the ceiling. */
function addShadowGaps(batch: GeometryBatch, room: RoomBox): void {
  const { x0, x1, z0, z1, height } = room;
  for (const [y, size] of [[0, 0.08], [height - 0.05, 0.05]] as const) {
    batch.panel('gap', [x0 + 0.006, y, z1], [0, 0, z0 - z1], [0, size, 0]);
    batch.panel('gap', [x1 - 0.006, y, z0], [0, 0, z1 - z0], [0, size, 0]);
  }
}

function addFloor(batch: GeometryBatch, room: RoomBox): void {
  const { x0, x1, z0, z1 } = room;
  batch.panel(
    'floor',
    [x0, 0, z1],
    [x1 - x0, 0, 0],
    [0, 0, z0 - z1],
    roomShade(room, 'y'),
    edgeStops(x1 - x0),
    edgeStops(z1 - z0),
  );
}

/** Oak slats on a slim steel frame. */
function addBench(batch: GeometryBatch, x: number, z: number): void {
  for (const offset of [-0.17, 0, 0.17]) {
    batch.box('wood', [x + offset - 0.075, 0.4, z - 0.95], [x + offset + 0.075, 0.45, z + 0.95]);
  }
  batch.box('metal', [x - 0.2, 0.37, z - 0.8], [x + 0.2, 0.4, z + 0.8]);
  for (const end of [-0.72, 0.69]) {
    for (const side of [-0.2, 0.17]) {
      batch.box('metal', [x + side, 0, z + end], [x + side + 0.03, 0.37, z + end + 0.03]);
    }
    batch.box('metal', [x - 0.2, 0, z + end], [x + 0.2, 0.02, z + end + 0.03]);
  }
}

/** Ceiling with a luminous slot, crossed by structural beams. */
function addHallCeiling(batch: GeometryBatch, room: RoomBox, beams: readonly number[]): void {
  const { x0, x1, z0, z1, height } = room;
  const half = Math.min(LAYLIGHT / 2, (x1 - x0) / 2 - 1.4) * (height > 6 ? 1.7 : 1);
  const margin = 0.9;
  const shade = roomShade(room, 'y', 0.96);
  const slab = (a: number, b: number, c: number, d: number): void => {
    batch.panel(
      'ceiling',
      [a, height, c],
      [b - a, 0, 0],
      [0, 0, d - c],
      shade,
      edgeStops(b - a),
      edgeStops(d - c),
    );
  };
  slab(x0, -half, z0, z1);
  slab(half, x1, z0, z1);
  slab(-half, half, z0, z0 + margin);
  slab(-half, half, z1 - margin, z1);

  const rise = height > 6 ? 1 : 0.8;
  const from = z0 + margin;
  const to = z1 - margin;
  // The sides of the shaft get brighter towards the sky.
  const glow = (_x: number, y: number): number => 0.86 + 0.14 * ((y - height) / rise);
  batch.panel('ceiling', [-half, height, to], [0, 0, from - to], [0, rise, 0], glow);
  batch.panel('ceiling', [half, height, from], [0, 0, to - from], [0, rise, 0], glow);
  batch.panel('ceiling', [half, height, to], [-half * 2, 0, 0], [0, rise, 0], glow);
  batch.panel('ceiling', [-half, height, from], [half * 2, 0, 0], [0, rise, 0], glow);
  batch.panel('laylight', [-half, height + rise, from], [half * 2, 0, 0], [0, 0, to - from]);

  // Slim blades filter the daylight and draw its rhythm on the floor.
  const count = Math.max(2, Math.round((to - from) / 0.86));
  for (let i = 1; i < count; i += 1) {
    const z = from + ((to - from) * i) / count;
    batch.box('ceiling', [-half, height + 0.12, z - 0.02], [half, height + 0.42, z + 0.02], () => 0.96);
  }
  for (const x of half > 2 ? [-half / 3, half / 3] : [0]) {
    batch.box('metal', [x - 0.018, height + 0.42, from], [x + 0.018, height + 0.5, to]);
  }
  for (const z of beams) {
    batch.box('ceiling', [x0, height - 0.38, z - 0.16], [x1, height, z + 0.16], () => 0.95);
  }
}

function addTrackLights(batch: GeometryBatch, state: HallState, height: number): void {
  const { hall, openDepth } = state;
  const z1 = -hall.lobby;
  const z0 = -(openDepth - D.farMargin);
  if (z1 - z0 < 1) return;
  for (const side of [-1, 1]) {
    const x = side * (hall.width / 2 - 1.9);
    batch.box('metal', [x - 0.025, height - 0.52, z0], [x + 0.025, height - 0.47, z1]);
    for (let z = z1 - D.slotSpacing / 2; z > z0; z -= D.slotSpacing) {
      batch.box('metal', [x - 0.06, height - 0.76, z - 0.06], [x + 0.06, height - 0.5, z + 0.06]);
      batch.panel(
        'lamp',
        [x - 0.045, height - 0.765, z - 0.045],
        [0.09, 0, 0],
        [0, 0, 0.09],
      );
    }
  }
}

/** Glazed entrance front of the atrium with daylight behind it. */
function addFacade(batch: GeometryBatch, room: RoomBox): void {
  const { x0, x1, height } = room;
  batch.panel('sky', [x1, 0, 1.1], [x0 - x1, 0, 0], [0, height, 0]);
  batch.panel('floor', [x0, 0, 1.1], [x1 - x0, 0, 0], [0, 0, -1.1], () => 0.9);
  const columns = 8;
  for (let i = 0; i <= columns; i += 1) {
    const x = x0 + ((x1 - x0) * i) / columns;
    batch.box('metal', [x - 0.045, 0, -0.02], [x + 0.045, height, 0.24]);
  }
  for (const y of [0, 3.1, height - 0.12]) {
    batch.box('metal', [x0, y, 0], [x1, y + 0.12, 0.2]);
  }
}

function addReception(batch: GeometryBatch): void {
  const [x, z] = [-5.3, -3.6];
  batch.box('metal', [x - 0.42, 0, z - 1.7], [x + 0.42, 0.08, z + 1.7]);
  batch.box('stone', [x - 0.5, 0.08, z - 1.8], [x + 0.5, 1.02, z + 1.8]);
  batch.box('accent', [x + 0.5, 0.09, z - 1.7], [x + 0.505, 0.11, z + 1.7]);
  batch.box('wood', [x - 0.55, 1.02, z - 1.85], [x + 0.55, 1.07, z + 1.85]);
}

/** Wall relief whose bar heights follow the recorded changes of this folder. */
export function buildActivityRelief(
  materials: MaterialLibrary,
  state: HallState,
  activity: readonly number[],
  reached: number,
): THREE.Group {
  const batch = new GeometryBatch();
  const width = Math.min(6.4, state.hall.width - 3);
  const most = Math.max(1, ...activity);
  const step = width / activity.length;
  const z = -state.openDepth;
  const base = 0.75;
  activity.forEach((value, index) => {
    const x = -width / 2 + step * (index + 0.5);
    const bar = Math.min(0.09, step * 0.42) / 2;
    const known = index <= reached;
    const height = known && value > 0 ? 0.14 + 1.75 * Math.sqrt(value / most) : 0.05;
    batch.box(
      index === reached ? 'accent' : 'brass',
      [x - bar, base, z],
      [x + bar, base + height, z + 0.07],
    );
  });
  batch.box('metal', [-width / 2 - 0.1, base - 0.05, z], [width / 2 + 0.1, base - 0.02, z + 0.12]);
  return batch.build(materials, () => false);
}

export function buildHallShell(
  state: HallState,
  theme: MuseumTheme,
  materials: MaterialLibrary,
  texts: MuseumTexts,
): RoomShell {
  const { hall, openDepth, corridorEnd } = state;
  const batch = new GeometryBatch();
  const top = new GeometryBatch();
  const isAtrium = hall.parentId === null;
  const half = hall.width / 2;
  const height = hall.height;
  const room: RoomBox = { x0: -half, x1: half, z0: -openDepth, z1: 0, height };
  const hasExit = corridorEnd !== null;

  addFloor(batch, room);
  const side = roomShade(room, 'x');
  addWall(batch, {
    material: 'wall', start: [-half, 0], direction: [0, -1], length: openDepth, height, shade: side,
  });
  addWall(batch, {
    material: 'wall', start: [half, -openDepth], direction: [0, 1], length: openDepth, height, shade: side,
  });
  addWall(batch, {
    material: 'feature',
    start: [-half, -openDepth],
    direction: [1, 0],
    length: hall.width,
    height,
    openings: hasExit ? [{ at: half, ...DOOR }] : [],
    shade: roomShade(room, 'z', 1.05),
  });
  if (isAtrium) {
    addFacade(batch, room);
    addReception(batch);
  } else {
    addWall(batch, {
      material: 'wall',
      start: [half, 0],
      direction: [-1, 0],
      length: hall.width,
      height,
      openings: [{ at: half, ...DOOR }],
      shade: roomShade(room, 'z'),
    });
    addPortal(batch, 0, D.wallThickness);
  }
  addShadowGaps(batch, room);
  if (hasExit) addPortal(batch, -hall.depth, -(hall.depth + D.wallThickness));

  const beams: number[] = [];
  for (let depth = hall.lobby; depth <= openDepth - 0.5; depth += D.bayDepth) {
    beams.push(-depth);
    for (const x of [-half, half - 0.2]) {
      batch.box('concrete', [x, 0, -depth - 0.16], [x + 0.2, height, -depth + 0.16], side);
      // A dark line on both sides separates the pillar from the stone.
      const edge = x < 0 ? x + 0.008 : x + 0.192;
      const [a, b] = x < 0 ? [x, edge] : [edge, x + 0.2];
      batch.box('gap', [a, 0, -depth - 0.174], [b, height, -depth + 0.174]);
    }
  }
  addHallCeiling(top, room, beams);
  addTrackLights(top, state, height);
  beams.slice(0, -1).forEach((z, index) => {
    if (index % 2 === 0) addBench(batch, index % 4 === 0 ? 1.5 : -1.5, z - D.bayDepth / 2);
  });

  const structure = batch.build(materials, castsShadow);
  const ceiling = top.build(materials, castsShadow);
  const shell = new GeometryBatch();
  addOutside(shell, room, D.wallThickness / 2, {
    front: isAtrium ? [] : [{ at: half, ...DOOR }],
    back: hasExit ? [{ at: half, ...DOOR }] : [],
  });
  const outside = shell.build(materials, castsShadow);

  const titleHeight = isAtrium ? 1.3 : 0.95;
  const title = new Sign(theme, {
    title: texts.hall(hall.id),
    detail: texts.hallDetail(hall.id),
    width: Math.min(hall.width - 1.2, 9),
    height: titleHeight,
    color: theme.text.light,
  });
  title.position.set(0, isAtrium ? 5 : 3.98, -openDepth + 0.02);
  structure.add(title);
  if (hall.parentId !== null) {
    const back = new Sign(theme, {
      title: `← ${texts.hall(hall.parentId)}`,
      width: 3.4,
      height: 0.42,
      color: theme.text.dark,
      weight: 400,
    });
    back.position.set(0, D.doorHeight + 0.42, -0.02);
    back.rotation.y = Math.PI;
    structure.add(back);
  }
  return { structure, ceiling, outside };
}

export function buildCorridorShell(
  state: HallState,
  theme: MuseumTheme,
  materials: MaterialLibrary,
  texts: MuseumTexts,
): RoomShell | null {
  const { hall, corridorEnd } = state;
  if (corridorEnd === null) return null;
  const batch = new GeometryBatch();
  const top = new GeometryBatch();
  const half = D.corridorWidth / 2;
  const height = D.corridorHeight;
  const start = hall.depth + D.wallThickness;
  const length = corridorEnd - start;
  const room: RoomBox = { x0: -half, x1: half, z0: -corridorEnd, z1: -start, height };
  const doors = hall.doors.filter((door) => state.openDoors.includes(door.hallId));
  const openingsOn = (side: -1 | 1): Opening[] =>
    doors
      .filter((door) => door.side === side)
      .map((door) => ({ at: side < 0 ? door.depth - start : corridorEnd - door.depth, ...DOOR }));

  addFloor(batch, room);
  addShadowGaps(batch, room);
  const shade = roomShade(room, 'x');
  addWall(batch, {
    material: 'wall', start: [-half, -start], direction: [0, -1], length, height, openings: openingsOn(-1), shade,
  });
  addWall(batch, {
    material: 'wall', start: [half, -corridorEnd], direction: [0, 1], length, height, openings: openingsOn(1), shade,
  });
  addWall(batch, {
    material: 'feature', start: [-half, -corridorEnd], direction: [1, 0], length: half * 2, height, shade: roomShade(room, 'z'),
  });
  addWall(batch, {
    material: 'wall',
    start: [half, -start],
    direction: [-1, 0],
    length: half * 2,
    height,
    openings: [{ at: half, ...DOOR }],
    shade: roomShade(room, 'z'),
  });
  batch.box('accent', [-0.02, 0.4, -corridorEnd], [0.02, height - 0.4, -corridorEnd + 0.03]);

  const ceilingShade = roomShade(room, 'y', 0.92);
  top.panel('ceiling', [-half, height, -corridorEnd], [half * 2, 0, 0], [0, 0, length], ceilingShade, edgeStops(half * 2), edgeStops(length));
  for (const x of [-1.75, 1.55]) {
    top.panel('laylight', [x, height - 0.01, -corridorEnd + 0.4], [0.2, 0, 0], [0, 0, length - 0.8]);
  }

  const structure = batch.build(materials, castsShadow);
  for (const door of doors) {
    const name = texts.hall(door.hallId);
    const sign = new Sign(theme, {
      title: name,
      width: D.doorWidth,
      height: 0.5,
      color: theme.text.dark,
      weight: 400,
    });
    sign.position.set(door.side * (half - 0.02), D.doorHeight + 0.42, -door.depth);
    sign.rotation.y = (-door.side * Math.PI) / 2;
    structure.add(sign);
    // Blade signs face people walking along the corridor.
    for (const facing of [0, Math.PI]) {
      const blade = new Sign(theme, {
        title: name,
        width: 1.15,
        height: 0.34,
        color: theme.text.light,
        background: theme.surfaces.metal,
        weight: 400,
      });
      blade.position.set(
        door.side * (half - 0.62),
        2.55,
        -door.depth + D.doorWidth / 2 + 0.3 + (facing === 0 ? 0.012 : -0.012),
      );
      blade.rotation.y = facing;
      structure.add(blade);
    }
  }
  const shell = new GeometryBatch();
  addOutside(shell, room, D.wallThickness / 2, {
    front: [{ at: half, ...DOOR }],
    left: openingsOn(-1),
    right: openingsOn(1),
  });
  return {
    structure,
    ceiling: top.build(materials, castsShadow),
    outside: shell.build(materials, castsShadow),
  };
}
