import * as THREE from 'three';
import type { MaterialKey, MaterialLibrary } from '../materials/materialLibrary.ts';

export type Vector = readonly [number, number, number];
export type Shade = (x: number, y: number, z: number) => number;

interface Buffers {
  position: number[];
  normal: number[];
  uv: number[];
  color: number[];
  index: number[];
}

/**
 * Collects architecture of one room and merges it into one mesh per material.
 * UVs are in metres and vertex colours carry baked ambient occlusion.
 */
export class GeometryBatch {
  readonly #buffers = new Map<MaterialKey, Buffers>();

  #buffer(material: MaterialKey): Buffers {
    let buffers = this.#buffers.get(material);
    if (!buffers) {
      buffers = { position: [], normal: [], uv: [], color: [], index: [] };
      this.#buffers.set(material, buffers);
    }
    return buffers;
  }

  /**
   * Adds a rectangle spanned by `u` and `v`; the visible side is `u × v`.
   * Stops subdivide the surface where the shading needs more detail.
   */
  panel(
    material: MaterialKey,
    origin: Vector,
    u: Vector,
    v: Vector,
    shade: Shade = () => 1,
    stopsU: readonly number[] = [0, 1],
    stopsV: readonly number[] = [0, 1],
  ): void {
    const buffers = this.#buffer(material);
    const normal = new THREE.Vector3(...u).cross(new THREE.Vector3(...v)).normalize();
    const base = buffers.position.length / 3;
    for (const t of stopsV) {
      for (const s of stopsU) {
        const x = origin[0] + u[0] * s + v[0] * t;
        const y = origin[1] + u[1] * s + v[1] * t;
        const z = origin[2] + u[2] * s + v[2] * t;
        buffers.position.push(x, y, z);
        buffers.normal.push(normal.x, normal.y, normal.z);
        if (Math.abs(normal.y) > 0.5) buffers.uv.push(x, z);
        else if (Math.abs(normal.x) > 0.5) buffers.uv.push(z, y);
        else buffers.uv.push(x, y);
        const value = shade(x, y, z);
        buffers.color.push(value, value, value);
      }
    }
    const columns = stopsU.length;
    for (let row = 0; row < stopsV.length - 1; row += 1) {
      for (let column = 0; column < columns - 1; column += 1) {
        const a = base + row * columns + column;
        buffers.index.push(a, a + 1, a + columns + 1, a, a + columns + 1, a + columns);
      }
    }
  }

  box(material: MaterialKey, min: Vector, max: Vector, shade?: Shade): void {
    const [x0, y0, z0] = min;
    const [x1, y1, z1] = max;
    const w = x1 - x0;
    const h = y1 - y0;
    const d = z1 - z0;
    this.panel(material, [x0, y0, z1], [w, 0, 0], [0, h, 0], shade);
    this.panel(material, [x1, y0, z0], [-w, 0, 0], [0, h, 0], shade);
    this.panel(material, [x1, y0, z1], [0, 0, -d], [0, h, 0], shade);
    this.panel(material, [x0, y0, z0], [0, 0, d], [0, h, 0], shade);
    this.panel(material, [x0, y1, z1], [w, 0, 0], [0, 0, -d], shade);
    this.panel(material, [x0, y0, z0], [w, 0, 0], [0, 0, d], shade);
  }

  build(materials: MaterialLibrary, castShadow: (key: MaterialKey) => boolean): THREE.Group {
    const group = new THREE.Group();
    for (const [key, buffers] of this.#buffers) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(buffers.position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(buffers.normal, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(buffers.uv, 2));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(buffers.color, 3));
      geometry.setIndex(buffers.index);
      const mesh = new THREE.Mesh(geometry, materials[key]);
      mesh.name = key;
      mesh.castShadow = castShadow(key);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

/** Disposes geometries below an object; materials are shared and stay alive. */
export function disposeGeometries(object: THREE.Object3D): void {
  object.traverse((child) => {
    if (child instanceof THREE.InstancedMesh) child.dispose();
    else if (child instanceof THREE.Mesh) (child.geometry as THREE.BufferGeometry).dispose();
  });
}
