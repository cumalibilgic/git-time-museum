import {
  classifyFile,
  type FileKind,
  type FileState,
  type Snapshot,
} from '@git-time-museum/shared';
import { DIMENSIONS as D } from './dimensions.ts';
import type { Hall, MuseumPlan } from './plan.ts';

/** What the selected commit did to an exhibit. */
export type ExhibitStatus = 'steady' | 'added' | 'modified' | 'renamed';

export interface Exhibit {
  readonly id: string;
  readonly file: FileState;
  readonly kind: FileKind;
  readonly hallId: string;
  readonly slot: number;
  readonly status: ExhibitStatus;
}

export interface DepartedExhibit {
  readonly id: string;
  readonly path: string;
  readonly slot: number;
  /** The file still exists, but in another hall. */
  readonly hasMoved: boolean;
}

export interface HallState {
  readonly hall: Hall;
  readonly exhibits: readonly Exhibit[];
  /** Files beyond the exhibit capacity. */
  readonly archived: readonly FileState[];
  /** Files the selected commit deleted or moved to another hall. */
  readonly departed: readonly DepartedExhibit[];
  /** Depth that is built at this commit; halls grow bay by bay. */
  readonly openDepth: number;
  /** Corridor length that is built, or null while no child hall is open. */
  readonly corridorEnd: number | null;
  readonly openDoors: readonly string[];
}

export interface MuseumState {
  readonly commitIndex: number;
  readonly halls: ReadonlyMap<string, HallState>;
  readonly exhibits: ReadonlyMap<string, Exhibit>;
}

function statusAt(file: FileState, spanFrom: number, index: number): ExhibitStatus {
  if (file.lastChanged !== index) return 'steady';
  if (file.firstSeen === index) return 'added';
  return spanFrom === index ? 'renamed' : 'modified';
}

/** Derives the museum at one commit. Only the files of the snapshot are shown. */
export function museumAt(plan: MuseumPlan, snapshot: Snapshot): MuseumState {
  const index = snapshot.commitIndex;
  const exhibits = new Map<string, Exhibit>();
  const content = new Map<
    string,
    { exhibits: Exhibit[]; archived: FileState[]; departed: DepartedExhibit[] }
  >();
  const open = new Set<string>([plan.atriumId]);

  for (const hall of plan.halls.values()) {
    const current: Exhibit[] = [];
    const archived: FileState[] = [];
    const departed: DepartedExhibit[] = [];
    for (const { life, span, slot } of hall.placements) {
      if (span.from <= index && index < span.to) {
        const file = snapshot.files.get(span.path);
        if (!file) continue;
        if (slot === null) {
          archived.push(file);
          continue;
        }
        const exhibit: Exhibit = {
          id: life.id,
          file,
          kind: classifyFile(span.path).kind,
          hallId: hall.id,
          slot,
          status: statusAt(file, span.from, index),
        };
        current.push(exhibit);
        exhibits.set(life.id, exhibit);
      } else if (span.to === index && slot !== null) {
        departed.push({
          id: life.id,
          path: span.path,
          slot,
          hasMoved: life.spans.some((other) => other.from <= index && index < other.to),
        });
      }
    }
    const taken = new Set(current.map((exhibit) => exhibit.slot));
    content.set(hall.id, {
      exhibits: current.sort((a, b) => a.slot - b.slot),
      archived,
      departed: departed.filter((exhibit) => !taken.has(exhibit.slot)),
    });
    if (current.length > 0 || archived.length > 0) {
      let id: string | null = hall.id;
      while (id !== null && !open.has(id)) {
        open.add(id);
        id = plan.halls.get(id)?.parentId ?? null;
      }
    }
  }

  const halls = new Map<string, HallState>();
  for (const id of open) {
    const hall = plan.halls.get(id) as Hall;
    const parts = content.get(id) ?? { exhibits: [], archived: [], departed: [] };
    const openDoors = hall.doors.filter((door) => open.has(door.hallId));
    const lastDoor = openDoors.at(-1);
    const usedSlots = [...parts.exhibits, ...parts.departed].reduce(
      (most, exhibit) => Math.max(most, exhibit.slot + 1),
      0,
    );
    const bays = Math.max(hall.bays > 0 ? 1 : 0, Math.ceil(usedSlots / D.slotsPerBay));
    const isVestibule = hall.bays === 0 && id !== plan.atriumId;
    halls.set(id, {
      hall,
      ...parts,
      openDepth:
        lastDoor || isVestibule || parts.archived.length > 0
          ? hall.depth
          : hall.lobby + bays * D.bayDepth + D.farMargin,
      corridorEnd: lastDoor ? lastDoor.depth + D.corridorMargin : null,
      openDoors: openDoors.map((door) => door.hallId),
    });
  }
  return { commitIndex: index, halls, exhibits };
}
