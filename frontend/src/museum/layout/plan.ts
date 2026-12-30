import type { Timeline } from '@git-time-museum/shared';
import { DIMENSIONS as D, MUSEUM_LIMITS } from './dimensions.ts';
import { selectFolders, type FolderSelection } from './folders.ts';
import {
  rectFrom,
  toWorld,
  turn,
  unite,
  type Frame,
  type Heading,
  type Point,
  type Rect,
} from './geometry.ts';
import { placeFiles, type Placement } from './placement.ts';

export interface CorridorDoor {
  readonly hallId: string;
  /** Distance from the hall entrance along its axis. */
  readonly depth: number;
  readonly side: -1 | 1;
}

export interface Hall {
  /** Folder path; the atrium uses the empty string. */
  readonly id: string;
  readonly title: string;
  readonly parentId: string | null;
  readonly childIds: readonly string[];
  /** Entrance at the origin, looking into the hall. */
  readonly frame: Frame;
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  /** Distance from the entrance to the first bay. */
  readonly lobby: number;
  readonly bays: number;
  /** Doors of the corridor behind the hall, in walking order. */
  readonly doors: readonly CorridorDoor[];
  readonly corridorEnd: number;
  readonly rect: Rect;
  readonly corridorRect: Rect | null;
  readonly placements: readonly Placement[];
}

export interface MuseumPlan {
  readonly atriumId: '';
  readonly halls: ReadonlyMap<string, Hall>;
  readonly bounds: Rect;
  readonly mergedFolders: number;
  hallFor(folder: string): string;
}

interface Block {
  readonly folder: string;
  readonly width: number;
  readonly depth: number;
  readonly bays: number;
  readonly lobby: number;
  readonly doors: readonly CorridorDoor[];
  readonly corridorEnd: number;
  /** Extents of the whole wing around the entrance. */
  readonly left: number;
  readonly right: number;
  readonly far: number;
}

const HALF_CORRIDOR = D.corridorWidth / 2;
const WING_START = HALF_CORRIDOR + D.wallThickness;

function measure(
  folder: string,
  selection: FolderSelection,
  placements: ReadonlyMap<string, readonly Placement[]>,
  blocks: Map<string, Block>,
): Block {
  const children = (selection.halls.get(folder)?.children ?? []).map((child) =>
    measure(child, selection, placements, blocks),
  );
  const slots = (placements.get(folder) ?? []).reduce(
    (most, placement) => Math.max(most, (placement.slot ?? -1) + 1),
    0,
  );
  const isAtrium = folder === '';
  const bays = Math.ceil(slots / D.slotsPerBay);
  const isVestibule = bays === 0 && !isAtrium;
  const width = isAtrium ? D.atriumWidth : isVestibule ? D.vestibuleWidth : D.hallWidth;
  const lobby = isAtrium ? D.atriumLobby : D.nearMargin;
  const depth = isVestibule ? D.vestibuleDepth : lobby + bays * D.bayDepth + D.farMargin;

  // Children hang off both sides of a corridor; each goes to the shorter side.
  const start = depth + D.wallThickness;
  const reach = { left: start, right: start };
  const doors: CorridorDoor[] = [];
  let left = width / 2;
  let right = width / 2;
  for (const child of children) {
    const onLeft = reach.left <= reach.right;
    const before = onLeft ? child.left : child.right;
    const after = onLeft ? child.right : child.left;
    const from = onLeft ? reach.left : reach.right;
    const door = Math.max(from + before, start + D.corridorMargin);
    const end = door + after + D.wallThickness;
    if (onLeft) {
      reach.left = end;
      left = Math.max(left, WING_START + child.far);
    } else {
      reach.right = end;
      right = Math.max(right, WING_START + child.far);
    }
    doors.push({ hallId: child.folder, depth: door, side: onLeft ? -1 : 1 });
  }
  doors.sort((a, b) => a.depth - b.depth || a.side - b.side);
  const lastDoor = doors.at(-1);
  const corridorEnd = lastDoor ? lastDoor.depth + D.corridorMargin : depth;

  const block: Block = {
    folder,
    width,
    depth,
    bays,
    lobby,
    doors,
    corridorEnd,
    left,
    right,
    far: Math.max(corridorEnd, reach.left, reach.right) + (doors.length > 0 ? D.wallThickness : 0),
  };
  blocks.set(folder, block);
  return block;
}

/**
 * Turns a repository into a floor plan. The plan covers every folder of the
 * loaded history, so a hall keeps its place while the timeline moves. It depends
 * on nothing but the history, which makes it reproducible.
 */
export function createPlan(
  timeline: Timeline,
  limits: { maxHalls: number; maxExhibitsPerHall: number } = MUSEUM_LIMITS,
): MuseumPlan {
  const paths = timeline.lives.flatMap((life) => life.spans.map((span) => span.path));
  const selection = selectFolders(paths, limits.maxHalls);
  const placements = placeFiles(timeline, selection, limits.maxExhibitsPerHall);
  const blocks = new Map<string, Block>();
  measure('', selection, placements, blocks);

  const halls = new Map<string, Hall>();
  const place = (folder: string, origin: Point, heading: Heading): void => {
    const block = blocks.get(folder) as Block;
    const info = selection.halls.get(folder);
    const frame: Frame = { origin, heading };
    const half = block.width / 2;
    const hasCorridor = block.doors.length > 0;
    halls.set(folder, {
      id: folder,
      title: info?.title ?? '',
      parentId: info?.parent ?? null,
      childIds: block.doors.map((door) => door.hallId),
      frame,
      width: block.width,
      height: folder === '' ? D.atriumHeight : D.hallHeight,
      depth: block.depth,
      lobby: block.lobby,
      bays: block.bays,
      doors: block.doors,
      corridorEnd: block.corridorEnd,
      rect: rectFrom(frame, -half, half, 0, block.depth),
      corridorRect: hasCorridor
        ? rectFrom(
            frame,
            -HALF_CORRIDOR,
            HALF_CORRIDOR,
            block.depth + D.wallThickness,
            block.corridorEnd,
          )
        : null,
      placements: placements.get(folder) ?? [],
    });
    for (const door of block.doors) {
      place(
        door.hallId,
        toWorld(frame, door.side * WING_START, door.depth),
        turn(heading, door.side),
      );
    }
  };
  place('', { x: 0, z: 0 }, 0);

  const rects = [...halls.values()].flatMap((hall) =>
    hall.corridorRect ? [hall.rect, hall.corridorRect] : [hall.rect],
  );
  return {
    atriumId: '',
    halls,
    bounds: unite(rects),
    mergedFolders: selection.mergedFolders,
    hallFor: selection.hallFor,
  };
}

/** Local position of a slot: odd slots stand on the right wall. */
/**
 * Where a slot is. The pair at the far end of a bay is used first, because it is
 * the one in view from the entrance.
 */
export function slotPosition(hall: Hall, slot: number): { side: number; depth: number } {
  const right = slot % 2 === 1;
  return {
    side: ((right ? 1 : -1) * hall.width) / 2,
    depth: hall.lobby + D.slotSpacing * ((Math.floor(slot / 2) ^ 1) + 0.5),
  };
}
