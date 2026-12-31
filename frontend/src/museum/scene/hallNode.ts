import * as THREE from 'three';
import { yawOf } from '../layout/geometry.ts';
import type { HallState } from '../layout/museumState.ts';
import { ExhibitField, type ExhibitAssets } from '../exhibits/exhibitField.ts';
import type { MaterialLibrary } from '../materials/materialLibrary.ts';
import type { MuseumTheme } from '../theme.ts';
import { Chronograph } from './chronograph.ts';
import { disposeGeometries } from './geometryBatch.ts';
import {
  buildActivityRelief,
  buildCorridorShell,
  buildHallShell,
  type RoomShell,
} from './hallShell.ts';
import type { MuseumScene } from './museumScene.ts';
import { disposeSigns } from './signs.ts';

export interface HallResources {
  readonly theme: MuseumTheme;
  readonly materials: MaterialLibrary;
  readonly assets: ExhibitAssets;
}

/** The built part of one hall. Rebuilds only what a new snapshot changes. */
export class HallNode extends THREE.Group {
  readonly #resources: HallResources;
  #shells: RoomShell[] = [];
  #shellKey = '';
  #relief: THREE.Group | null = null;
  #reliefKey = '';
  #field: ExhibitField | null = null;
  #fieldKey = '';
  #known: Set<string> | null = null;
  #chronograph: Chronograph | null = null;
  #showCeilings = true;

  constructor(state: HallState, resources: HallResources) {
    super();
    this.#resources = resources;
    const { origin, heading } = state.hall.frame;
    this.position.set(origin.x, 0, origin.z);
    this.rotation.y = yawOf(heading);
  }

  /** Returns true when visible geometry changed. */
  update(state: HallState, scene: MuseumScene): boolean {
    const { hall } = state;
    const { theme, materials, assets } = this.#resources;
    const { texts, activity } = scene;
    let changed = false;

    const shellKey = JSON.stringify([
      state.openDepth,
      state.corridorEnd,
      state.openDoors.map((id) => texts.hall(id)),
      texts.hall(hall.id),
      texts.hallDetail(hall.id),
    ]);
    if (shellKey !== this.#shellKey) {
      this.#shellKey = shellKey;
      this.#clearShells();
      const room = buildHallShell(state, theme, materials, texts);
      const corridor = buildCorridorShell(state, theme, materials, texts);
      this.#shells = corridor ? [room, corridor] : [room];
      for (const shell of this.#shells) {
        shell.ceiling.visible = this.#showCeilings;
        shell.outside.visible = !this.#showCeilings;
        this.add(shell.structure, shell.ceiling, shell.outside);
      }
      changed = true;
    }

    // Halls that continue into a corridor have a door where the relief would be.
    const reliefKey = state.corridorEnd === null ? `${state.openDepth}/${activity.reached.halls}` : '';
    if (reliefKey !== this.#reliefKey) {
      this.#reliefKey = reliefKey;
      this.#clearRelief();
      if (reliefKey !== '') {
        const values = activity.halls.get(hall.id) ?? [];
        this.#relief = buildActivityRelief(materials, state, values, activity.reached.halls);
        this.add(this.#relief);
      }
      changed = true;
    }

    const fieldKey = JSON.stringify([
      state.exhibits.map((e) => [e.id, e.slot, e.status, texts.exhibit(e.id, e.file.path)]),
      state.departed.map((e) => [e.id, e.slot, e.hasMoved]),
      state.archived.length,
    ]);
    if (fieldKey !== this.#fieldKey) {
      this.#fieldKey = fieldKey;
      const known = this.#known;
      const appearing = new Set(
        known ? state.exhibits.filter((e) => !known.has(e.id)).map((e) => e.id) : [],
      );
      this.#clearField();
      this.#field = new ExhibitField(state, theme, materials, assets, texts, appearing);
      this.#known = new Set(state.exhibits.map((e) => e.id));
      this.add(this.#field);
      changed = true;
    }

    if (hall.parentId === null) {
      if (!this.#chronograph) {
        this.#chronograph = new Chronograph(activity.repository, materials, hall.height - 4.7);
        this.#chronograph.position.set(0, 4.7, -hall.lobby / 2 - 0.9);
        this.add(this.#chronograph);
      }
      this.#chronograph.setReached(activity.reached.repository);
      changed = true;
    }
    return changed;
  }

  setCeilingsVisible(visible: boolean): void {
    this.#showCeilings = visible;
    for (const shell of this.#shells) {
      shell.ceiling.visible = visible;
      shell.outside.visible = !visible;
    }
    if (this.#chronograph) this.#chronograph.visible = visible;
  }

  /** Floors are hidden while their reflection is rendered. */
  setFloorsVisible(visible: boolean): void {
    for (const shell of this.#shells) {
      const floor = shell.structure.getObjectByName('floor');
      if (floor) floor.visible = visible;
    }
  }

  get isAnimating(): boolean {
    return this.#field?.isAnimating ?? false;
  }

  advance(seconds: number): void {
    this.#field?.advance(seconds);
  }

  #clearShells(): void {
    for (const { structure, ceiling, outside } of this.#shells) {
      disposeSigns(structure);
      disposeGeometries(structure);
      disposeGeometries(ceiling);
      disposeGeometries(outside);
      this.remove(structure, ceiling, outside);
    }
    this.#shells = [];
  }

  #clearRelief(): void {
    if (!this.#relief) return;
    disposeGeometries(this.#relief);
    this.remove(this.#relief);
    this.#relief = null;
  }

  #clearField(): void {
    if (!this.#field) return;
    this.#field.dispose();
    this.remove(this.#field);
    this.#field = null;
  }

  override dispose(): void {
    this.#clearShells();
    this.#clearRelief();
    this.#clearField();
    this.#chronograph?.dispose();
  }
}
