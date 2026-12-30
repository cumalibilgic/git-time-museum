import type { FileKind } from '@git-time-museum/shared';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MaterialKey } from '../materials/materialLibrary.ts';

export interface ExhibitPart {
  readonly geometry: THREE.BufferGeometry;
  readonly material: MaterialKey;
}

export interface ExhibitModel {
  readonly parts: readonly ExhibitPart[];
  /** Centre of the name plate, relative to the foot of the wall. */
  readonly plate: { readonly y: number; readonly z: number };
}

/** Models stand on the floor with their back to the wall (z = 0) and face +Z. */
class ModelBuilder {
  readonly #parts = new Map<MaterialKey, THREE.BufferGeometry[]>();

  add(material: MaterialKey, geometry: THREE.BufferGeometry, x = 0, y = 0, z = 0): this {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.translate(x, y, z);
    const list = this.#parts.get(material);
    if (list) list.push(flat);
    else this.#parts.set(material, [flat]);
    return this;
  }

  box(material: MaterialKey, w: number, h: number, d: number, x: number, y: number, z: number): this {
    return this.add(material, new THREE.BoxGeometry(w, h, d), x, y, z);
  }

  /** Stone plinth with a recessed foot; returns the height of its top. */
  plinth(height: number, width = 1.22, depth = 0.82): this {
    this.box('metal', width - 0.12, 0.07, depth - 0.12, 0, 0.035, 0.68);
    return this.box('stone', width, height - 0.07, depth, 0, (height + 0.07) / 2, 0.68);
  }

  frame(w: number, h: number, bar: number, depth: number, y: number, z: number): this {
    this.box('metal', w, bar, depth, 0, y + h / 2 - bar / 2, z);
    this.box('metal', w, bar, depth, 0, y - h / 2 + bar / 2, z);
    this.box('metal', bar, h - bar * 2, depth, -w / 2 + bar / 2, y, z);
    return this.box('metal', bar, h - bar * 2, depth, w / 2 - bar / 2, y, z);
  }

  /** Glass cover with thin metal edges. */
  vitrine(w: number, h: number, d: number, bottom: number, z: number): this {
    this.box('glass', w, h, d, 0, bottom + h / 2, z);
    const t = 0.018;
    for (const x of [-w / 2, w / 2]) {
      for (const side of [-d / 2, d / 2]) this.box('metal', t, h, t, x, bottom + h / 2, z + side);
      for (const y of [bottom, bottom + h]) this.box('metal', t, t, d, x, y, z);
    }
    for (const side of [-d / 2, d / 2]) {
      for (const y of [bottom, bottom + h]) this.box('metal', w, t, t, 0, y, z + side);
    }
    return this;
  }

  build(plate: ExhibitModel['plate']): ExhibitModel {
    const parts: ExhibitPart[] = [];
    for (const [material, geometries] of this.#parts) {
      const geometry = mergeGeometries(geometries);
      for (const piece of geometries) piece.dispose();
      parts.push({ geometry, material });
    }
    return { parts, plate };
  }
}

const ON_WALL = { y: 0.92, z: 0.035 };
const ON_PLINTH = { y: 0.62, z: 1.105 };

/** Digital panel for JavaScript and TypeScript. */
function screenModel(): ExhibitModel {
  return new ModelBuilder()
    .box('metal', 0.5, 0.5, 0.1, 0, 1.78, 0.05)
    .box('metal', 1.76, 1.32, 0.07, 0, 1.78, 0.13)
    .add('screen', new THREE.PlaneGeometry(1.66, 1.22), 0, 1.78, 0.168)
    .box('accent', 1.66, 0.012, 0.012, 0, 1.135, 0.16)
    .build(ON_WALL);
}

/** Two intertwined ribbons under glass for Python. */
function helixModel(): ExhibitModel {
  const ribbon = (phase: number): THREE.BufferGeometry => {
    const points = Array.from({ length: 48 }, (_, i) => {
      const t = i / 47;
      const angle = t * Math.PI * 3.5 + phase;
      const radius = 0.2 + 0.05 * Math.sin(t * Math.PI);
      return new THREE.Vector3(Math.cos(angle) * radius, t * 0.92, Math.sin(angle) * radius);
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 90, 0.058, 12);
  };
  return new ModelBuilder()
    .plinth(0.95)
    .add('metal', new THREE.CylinderGeometry(0.4, 0.4, 0.035, 48), 0, 0.968, 0.68)
    .add('brass', ribbon(0), 0, 1.06, 0.68)
    .add('steel', ribbon(Math.PI), 0, 1.06, 0.68)
    .add('glass', new THREE.CylinderGeometry(0.38, 0.38, 1.15, 40, 1, true), 0, 1.56, 0.68)
    .add('metal', new THREE.TorusGeometry(0.38, 0.011, 8, 48).rotateX(Math.PI / 2), 0, 2.135, 0.68)
    .build(ON_PLINTH);
}

/** Stone stele with inlaid lines for other languages. */
function steleModel(): ExhibitModel {
  const model = new ModelBuilder()
    .box('metal', 1.2, 0.1, 0.5, 0, 0.05, 0.42)
    .box('stone', 1.06, 2.2, 0.26, 0, 1.2, 0.42);
  const lengths = [0.62, 0.44, 0.7, 0.3, 0.54, 0.66, 0.38, 0.58];
  lengths.forEach((length, i) => {
    const indent = [0, 0.1, 0.1, 0.2, 0.2, 0.1, 0.1, 0][i] ?? 0;
    const material = i === 3 ? 'accent' : 'brass';
    model.box(material, length, 0.03, 0.014, -0.4 + indent + length / 2, 2.1 - i * 0.11, 0.553);
  });
  return model.build({ y: 0.82, z: 0.565 });
}

/** Fanned fins for style sheets. */
function finsModel(): ExhibitModel {
  const model = new ModelBuilder().plinth(0.95);
  const materials: MaterialKey[] = ['brass', 'wood', 'paper', 'steel', 'enamel', 'paper', 'metal'];
  materials.forEach((material, i) => {
    const angle = ((i - 3) / 3) * 0.62;
    const fin = new THREE.BoxGeometry(0.105, 1.12, 0.02);
    fin.translate(0, 0.56, 0).rotateZ(-angle);
    model.add(material, fin, 0, 0.99, 0.62 + i * 0.03);
  });
  return model
    .add('metal', new THREE.CylinderGeometry(0.075, 0.075, 0.3, 24).rotateX(Math.PI / 2), 0, 1.0, 0.7)
    .build(ON_PLINTH);
}

/** Open book in a vitrine for documents. */
function bookModel(): ExhibitModel {
  const tilt = -0.42;
  const page = (side: -1 | 1): THREE.BufferGeometry => {
    const geometry = new THREE.PlaneGeometry(0.4, 0.56, 14, 1);
    const position = geometry.getAttribute('position') as THREE.BufferAttribute;
    const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i += 1) {
      const across = (position.getX(i) + 0.2) / 0.4;
      const fromSpine = side > 0 ? across : 1 - across;
      position.setZ(i, 0.055 + Math.sin(fromSpine * Math.PI * 0.85) * 0.05 - fromSpine * 0.025);
      uv.setX(i, (side > 0 ? 0.5 : 0) + uv.getX(i) * 0.5);
    }
    geometry.computeVertexNormals();
    return geometry.translate(side * 0.2, 0, 0).rotateX(-Math.PI / 2 - tilt);
  };
  const slab = (w: number, h: number, d: number): THREE.BufferGeometry =>
    new THREE.BoxGeometry(w, d, h).rotateX(-tilt);
  return new ModelBuilder()
    .plinth(0.95)
    .add('metal', new THREE.BoxGeometry(0.5, 0.2, 0.08), 0, 1.05, 0.6)
    .add('wood', slab(0.9, 0.64, 0.04), 0, 1.19, 0.68)
    .add('paper', slab(0.8, 0.57, 0.05), 0, 1.225, 0.68)
    .add('pages', page(-1), 0, 1.215, 0.68)
    .add('pages', page(1), 0, 1.215, 0.68)
    .vitrine(1.1, 0.72, 0.74, 0.96, 0.68)
    .build(ON_PLINTH);
}

/** Framed picture for images. */
function pictureModel(): ExhibitModel {
  return new ModelBuilder()
    .box('paper', 1.74, 1.4, 0.03, 0, 1.86, 0.03)
    .frame(1.82, 1.48, 0.045, 0.09, 1.86, 0.045)
    .add('artwork', new THREE.PlaneGeometry(1.4, 1.09), 0, 1.86, 0.05)
    .box('metal', 0.03, 0.03, 0.3, 0, 2.66, 0.15)
    .box('brass', 0.7, 0.045, 0.07, 0, 2.66, 0.3)
    .build({ y: 0.92, z: 0.035 });
}

/** Panel of key and value tiles for configuration and data. */
function tilesModel(): ExhibitModel {
  const model = new ModelBuilder().box('metal', 1.5, 1.5, 0.05, 0, 1.85, 0.05);
  const rows = 6;
  for (let row = 0; row < rows; row += 1) {
    const y = 2.44 - row * 0.236;
    const width = [0.72, 0.5, 0.82, 0.62, 0.4, 0.74][row] ?? 0.6;
    model.box('brass', 0.36, 0.15, 0.035, -0.48, y, 0.09);
    model.box(row === 2 ? 'enamel' : 'steel', width, 0.15, 0.022, -0.24 + width / 2, y, 0.085);
  }
  return model.build(ON_WALL);
}

/** Grid of test specimens on pins for test files. */
function specimenModel(): ExhibitModel {
  const model = new ModelBuilder().plinth(0.95).box('metal', 0.98, 0.03, 0.6, 0, 0.98, 0.68);
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      const x = -0.36 + column * 0.24;
      const height = 0.16 + row * 0.19;
      const z = 0.86 - row * 0.18;
      model.add('steel', new THREE.CylinderGeometry(0.008, 0.008, height, 8), x, 0.99 + height / 2, z);
      const sample =
        (row * 4 + column) % 5 === 2
          ? new THREE.OctahedronGeometry(0.078)
          : new THREE.SphereGeometry(0.066, 20, 14);
      model.add((row + column) % 3 === 0 ? 'brass' : 'enamel', sample, x, 1.04 + height, z);
    }
  }
  return model.vitrine(1.1, 0.8, 0.74, 0.96, 0.68).build(ON_PLINTH);
}

/** Polished sphere in a ring for everything else. */
function sphereModel(): ExhibitModel {
  return new ModelBuilder()
    .plinth(0.95)
    .add('metal', new THREE.CylinderGeometry(0.17, 0.22, 0.09, 40), 0, 0.99, 0.68)
    .add('steel', new THREE.SphereGeometry(0.31, 48, 32), 0, 1.33, 0.68)
    .add('brass', new THREE.TorusGeometry(0.42, 0.018, 12, 72).rotateX(1.15), 0, 1.33, 0.68)
    .build(ON_PLINTH);
}

/** Drawer cabinet holding the files that exceed the capacity of a hall. */
export function createArchiveModel(): ExhibitModel {
  const model = new ModelBuilder().box('metal', 1.7, 1.9, 0.6, 0, 0.95, 0.3);
  for (let row = 0; row < 6; row += 1) {
    for (const x of [-0.41, 0.41]) {
      model.box('wood', 0.78, 0.26, 0.03, x, 0.22 + row * 0.295, 0.61);
      model.box('brass', 0.18, 0.02, 0.03, x, 0.27 + row * 0.295, 0.635);
    }
  }
  return model.build({ y: 2.15, z: 0.03 });
}

export function createExhibitModels(): Readonly<Record<FileKind, ExhibitModel>> {
  return {
    script: screenModel(),
    python: helixModel(),
    code: steleModel(),
    style: finsModel(),
    document: bookModel(),
    image: pictureModel(),
    config: tilesModel(),
    test: specimenModel(),
    other: sphereModel(),
  };
}

export function disposeModel(model: ExhibitModel): void {
  for (const part of model.parts) part.geometry.dispose();
}
