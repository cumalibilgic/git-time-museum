import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/materialLibrary.ts';

const RADIUS = 2.7;

/**
 * The suspended ring of the atrium. Every fin stands for one stretch of the
 * loaded history, its length follows the number of changed files, and the lit
 * part ends at the selected commit.
 */
export class Chronograph extends THREE.Group {
  readonly #activity: readonly number[];
  readonly #past: THREE.InstancedMesh;
  readonly #future: THREE.InstancedMesh;
  readonly #rings: THREE.InstancedMesh;

  constructor(activity: readonly number[], materials: MaterialLibrary, ceilingHeight: number) {
    super();
    this.#activity = activity;
    const fin = new THREE.BoxGeometry(0.014, 1, 0.085);
    this.#past = new THREE.InstancedMesh(fin, materials.accent, activity.length);
    this.#future = new THREE.InstancedMesh(fin, materials.steel, activity.length);
    const ring = new THREE.TorusGeometry(RADIUS, 0.028, 10, 160).rotateX(Math.PI / 2);
    this.#rings = new THREE.InstancedMesh(ring, materials.brass, 2);
    this.#rings.setMatrixAt(0, new THREE.Matrix4());
    this.#rings.setMatrixAt(
      1,
      new THREE.Matrix4().makeScale(0.8, 1, 0.8).setPosition(0, 0.42, 0),
    );
    const cable = new THREE.CylinderGeometry(0.008, 0.008, ceilingHeight, 6);
    const cables = new THREE.InstancedMesh(cable, materials.metal, 4);
    for (let i = 0; i < 4; i += 1) {
      const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
      cables.setMatrixAt(
        i,
        new THREE.Matrix4().setPosition(
          Math.cos(angle) * RADIUS,
          ceilingHeight / 2,
          Math.sin(angle) * RADIUS,
        ),
      );
    }
    this.#past.castShadow = this.#future.castShadow = this.#rings.castShadow = true;
    this.add(this.#past, this.#future, this.#rings, cables);
  }

  setReached(reached: number): void {
    const most = Math.max(1, ...this.#activity);
    const matrix = new THREE.Matrix4();
    const rotation = new THREE.Quaternion();
    const axis = new THREE.Vector3(0, 1, 0);
    let past = 0;
    let future = 0;
    this.#activity.forEach((value, index) => {
      // Starts at the side facing the entrance and runs clockwise.
      const angle = Math.PI / 2 + (index / this.#activity.length) * Math.PI * 2;
      const length = 0.16 + 1.05 * Math.sqrt(value / most);
      rotation.setFromAxisAngle(axis, -angle + Math.PI / 2);
      matrix.compose(
        new THREE.Vector3(Math.cos(angle) * RADIUS, -length / 2, Math.sin(angle) * RADIUS),
        rotation,
        new THREE.Vector3(1, length, 1),
      );
      if (index <= reached) this.#past.setMatrixAt(past++, matrix);
      else this.#future.setMatrixAt(future++, matrix);
    });
    this.#past.count = past;
    this.#future.count = future;
    this.#past.instanceMatrix.needsUpdate = true;
    this.#future.instanceMatrix.needsUpdate = true;
  }

  override dispose(): void {
    for (const child of this.children) {
      if (!(child instanceof THREE.InstancedMesh)) continue;
      (child.geometry as THREE.BufferGeometry).dispose();
      child.dispose();
    }
  }
}
