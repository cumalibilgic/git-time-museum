import { classifyFile, type FileKind } from '@git-time-museum/shared';
import type { FieldMotions, Motion } from './motions.ts';
import * as THREE from 'three';
import type { Exhibit, HallState } from '../layout/museumState.ts';
import { slotPosition, type Hall } from '../layout/plan.ts';
import type { MaterialLibrary } from '../materials/materialLibrary.ts';
import type { MarkerStatus, MuseumTexts } from '../scene/museumScene.ts';
import type { MuseumTheme } from '../theme.ts';
import type { ExhibitModel } from './exhibitModels.ts';
import { LabelSheet, type PlacedLabel } from './labelSheet.ts';

export interface ExhibitAssets {
  readonly models: Readonly<Record<FileKind, ExhibitModel>>;
  readonly archive: ExhibitModel;
  /** Shared geometry of light, shadow and marker decals. */
  readonly decals: {
    readonly wash: THREE.BufferGeometry;
    readonly ground: THREE.BufferGeometry;
    readonly marker: THREE.BufferGeometry;
    readonly ghost: THREE.BufferGeometry;
  };
}

const MOTION_SECONDS: Readonly<Record<Motion | 'unroll', number>> = {
  rise: 1,
  settle: 1.1,
  sink: 0.9,
  lift: 0.9,
  unroll: 0.7,
};

export function createDecals(): ExhibitAssets['decals'] {
  return {
    wash: new THREE.PlaneGeometry(2.5, 3.9).translate(0, 2.4, 0.02),
    ground: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    marker: new THREE.BoxGeometry(1.7, 0.02, 0.05).translate(0, 0.012, 1.42),
    ghost: new THREE.EdgesGeometry(new THREE.BoxGeometry(1.15, 1.9, 0.7).translate(0, 0.98, 0.6)),
  };
}

export function slotMatrix(hall: Hall, slot: number): THREE.Matrix4 {
  const { side, depth } = slotPosition(hall, slot);
  return new THREE.Matrix4()
    .makeRotationY(side < 0 ? Math.PI / 2 : -Math.PI / 2)
    .setPosition(side, 0, -depth);
}

const easeOut = (t: number): number => 1 - (1 - t) ** 3;

/** Writes the state of a movement at `t` (0..1) into `target`. */
function pose(motion: Motion | 'unroll', t: number, target: THREE.Matrix4): THREE.Matrix4 {
  const shown = Math.max(0.001, motion === 'sink' || motion === 'lift' ? 1 - t ** 2.4 : easeOut(t));
  switch (motion) {
    case 'rise':
    case 'sink':
      return target.makeScale(0.82 + 0.18 * shown, shown, 0.82 + 0.18 * shown);
    case 'settle':
    case 'lift':
      return target.makeScale(shown, shown, shown).setPosition(0, (1 - shown) * 1.5, (1 - shown) * 0.68);
    case 'unroll':
      return target.makeScale(shown, 1, 1);
  }
}

interface Animated {
  readonly mesh: THREE.InstancedMesh;
  readonly index: number;
  readonly base: THREE.Matrix4;
  readonly delay: number;
  readonly motion: Motion | 'unroll';
}

/** All exhibits of one hall in instanced meshes: one draw call per part. */
export class ExhibitField extends THREE.Group {
  #animated: Animated[] = [];
  #elapsed = 0;
  readonly #leaving: THREE.InstancedMesh[] = [];
  readonly #ghostMaterials: THREE.LineBasicMaterial[] = [];
  readonly #markerMaterial: THREE.MeshBasicMaterial | null = null;

  constructor(
    state: HallState,
    theme: MuseumTheme,
    materials: MaterialLibrary,
    assets: ExhibitAssets,
    texts: MuseumTexts,
    motions: FieldMotions,
    isNews: boolean,
  ) {
    super();
    const { hall, exhibits } = state;
    const placed = exhibits.map((exhibit) => ({
      exhibit,
      matrix: slotMatrix(hall, exhibit.slot),
    }));
    // Old exhibits make room before new ones arrive.
    const pause = motions.leaving.size > 0 ? 0.35 : 0;
    const arrivals = new Map(
      [...motions.arriving].map(([id, motion], i) => [id, { motion, delay: pause + Math.min(i * 0.05, 0.6) }]),
    );

    const addInstances = (
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      entries: readonly { matrix: THREE.Matrix4; id?: string }[],
      solid: boolean,
    ): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(geometry, material, entries.length);
      entries.forEach(({ matrix, id }, index) => {
        mesh.setMatrixAt(index, matrix);
        const arrival = id === undefined ? undefined : arrivals.get(id);
        if (arrival) this.#animated.push({ mesh, index, base: matrix, ...arrival });
      });
      mesh.castShadow = solid && material !== materials.glass;
      mesh.receiveShadow = solid;
      mesh.renderOrder = solid ? 0 : 1;
      this.add(mesh);
      return mesh;
    };

    const byKind = new Map<FileKind, { exhibit: Exhibit; matrix: THREE.Matrix4 }[]>();
    for (const entry of placed) {
      const list = byKind.get(entry.exhibit.kind);
      if (list) list.push(entry);
      else byKind.set(entry.exhibit.kind, [entry]);
    }
    for (const [kind, entries] of byKind) {
      const instances = entries.map(({ exhibit, matrix }) => ({ matrix, id: exhibit.id }));
      for (const part of assets.models[kind].parts) {
        addInstances(part.geometry, materials[part.material], instances, true);
      }
    }

    if (placed.length > 0) {
      const { wash, ground } = assets.decals;
      const onFloor = (z: number, width: number, depth: number, y: number) =>
        placed.map(({ exhibit, matrix }) => ({
          matrix: matrix
            .clone()
            .multiply(new THREE.Matrix4().makeTranslation(0, y, z))
            .scale(new THREE.Vector3(width, 1, depth)),
          id: exhibit.id,
        }));
      addInstances(wash, materials.wash, placed.map(({ exhibit, matrix }) => ({ matrix, id: exhibit.id })), false);
      addInstances(ground, materials.contact, onFloor(0.62, 1.9, 1.6, 0.004), false);
      addInstances(ground, materials.pool, onFloor(1.7, 3.2, 3.2, 0.006), false);
    }

    const markers: { matrix: THREE.Matrix4; status: MarkerStatus }[] = [
      ...placed.flatMap(({ exhibit, matrix }) =>
        exhibit.status === 'steady' ? [] : [{ matrix, status: exhibit.status }],
      ),
      ...state.departed.map((departed) => ({
        matrix: slotMatrix(hall, departed.slot),
        status: departed.hasMoved ? ('renamed' as const) : ('departed' as const),
      })),
    ];
    if (markers.length > 0) {
      this.#markerMaterial = new THREE.MeshBasicMaterial();
      const mesh = addInstances(assets.decals.marker, this.#markerMaterial, markers, false);
      markers.forEach(({ matrix, status }, index) => {
        if (isNews) this.#animated.push({ mesh, index, base: matrix, delay: 0.1, motion: 'unroll' });
        mesh.setColorAt(index, new THREE.Color(theme.status[status]).multiplyScalar(1.5));
      });
    }
    for (const departed of state.departed) {
      const motion = motions.leaving.get(departed.id);
      if (!motion) continue;
      const matrix = slotMatrix(hall, departed.slot);
      for (const part of assets.models[classifyFile(departed.path).kind].parts) {
        const mesh = addInstances(part.geometry, materials[part.material], [{ matrix }], true);
        this.#leaving.push(mesh);
        this.#animated.push({ mesh, index: 0, base: matrix, delay: 0, motion });
      }
    }
    if (state.departed.length > 0) {
      const [deleted, moved] = [theme.status.departed, theme.status.renamed].map(
        (color) => new THREE.LineBasicMaterial({ color }),
      ) as [THREE.LineBasicMaterial, THREE.LineBasicMaterial];
      this.#ghostMaterials.push(deleted, moved);
      for (const departed of state.departed) {
        const ghost = new THREE.LineSegments(assets.decals.ghost, departed.hasMoved ? moved : deleted);
        ghost.applyMatrix4(slotMatrix(hall, departed.slot));
        this.add(ghost);
      }
    }

    const labels: PlacedLabel[] = [];
    const label = (matrix: THREE.Matrix4, model: ExhibitModel, title: string, kind: FileKind): void => {
      labels.push({
        title,
        kind,
        matrix: matrix
          .clone()
          .multiply(new THREE.Matrix4().makeTranslation(0, model.plate.y, model.plate.z)),
      });
    };
    for (const { exhibit, matrix } of placed) {
      label(matrix, assets.models[exhibit.kind], texts.exhibit(exhibit.id, exhibit.file.path), exhibit.kind);
    }
    for (const departed of state.departed) {
      label(slotMatrix(hall, departed.slot), assets.archive, `${departed.hasMoved ? 'Moved' : 'Removed'}: ${texts.exhibit(departed.id, departed.path)}`, 'other');
    }
    if (state.archived.length > 0) {
      const matrix = new THREE.Matrix4().setPosition(-hall.width / 2 + 1.6, 0, -hall.depth);
      for (const part of assets.archive.parts) {
        addInstances(part.geometry, materials[part.material], [{ matrix }], true);
      }
      label(matrix, assets.archive, `Archive: ${state.archived.length} more files`, 'other');
    }
    if (labels.length > 0) this.add(new LabelSheet(theme, labels));
    if (this.#animated.length > 0) this.advance(0);
  }

  get isAnimating(): boolean {
    return this.#animated.length > 0;
  }

  /** Ends all movements at once, for pictures and reduced motion. */
  finish(): void {
    this.advance(60);
  }

  advance(seconds: number): void {
    if (this.#animated.length === 0) return;
    this.#elapsed += seconds;
    const place = new THREE.Matrix4();
    const result = new THREE.Matrix4();
    let running = false;
    for (const { mesh, index, base, delay, motion } of this.#animated) {
      const t = Math.min(1, Math.max(0, (this.#elapsed - delay) / MOTION_SECONDS[motion]));
      if (t < 1) running = true;
      mesh.setMatrixAt(index, result.multiplyMatrices(base, pose(motion, t, place)));
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (running) return;
    this.#animated = [];
    for (const mesh of this.#leaving) mesh.visible = false;
  }

  override dispose(): void {
    for (const child of this.children) {
      if (child instanceof THREE.InstancedMesh || child instanceof LabelSheet) child.dispose();
    }
    for (const material of this.#ghostMaterials) material.dispose();
    this.#markerMaterial?.dispose();
  }
}
