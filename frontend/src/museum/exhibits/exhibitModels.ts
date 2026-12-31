import type { FileKind } from '@git-time-museum/shared';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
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

  /** A box with softened edges, which catch the light like real material. */
  soft(material: MaterialKey, w: number, h: number, d: number, x: number, y: number, z: number, radius = 0.012): this {
    return this.add(material, new RoundedBoxGeometry(w, h, d, 1, radius), x, y, z);
  }

  /** Stone plinth with a recessed foot and a thin bronze line below its top. */
  plinth(height: number, width = 1.22, depth = 0.82): this {
    const cap = 0.055;
    this.box('gap', width - 0.1, 0.06, depth - 0.1, 0, 0.03, 0.68);
    this.soft('stone', width, height - 0.06 - cap - 0.014, depth, 0, (height + 0.06 - cap - 0.014) / 2, 0.68);
    this.box('brass', width - 0.03, 0.014, depth - 0.03, 0, height - cap - 0.007, 0.68);
    return this.soft('stone', width, cap, depth, 0, height - cap / 2, 0.68);
  }

  frame(w: number, h: number, bar: number, depth: number, y: number, z: number, material: MaterialKey = 'metal'): this {
    this.soft(material, w, bar, depth, 0, y + h / 2 - bar / 2, z, 0.006);
    this.soft(material, w, bar, depth, 0, y - h / 2 + bar / 2, z, 0.006);
    this.soft(material, bar, h - bar, depth, -w / 2 + bar / 2, y, z, 0.006);
    return this.soft(material, bar, h - bar, depth, w / 2 - bar / 2, y, z, 0.006);
  }

  /** Glass cover: polished glass edges in a bronze channel, without a cage. */
  vitrine(w: number, h: number, d: number, bottom: number, z: number): this {
    this.box('glass', w, h, d, 0, bottom + h / 2, z);
    const t = 0.009;
    const top = bottom + h;
    for (const x of [-w / 2, w / 2]) {
      for (const side of [-d / 2, d / 2]) this.box('glassEdge', t, h, t, x, bottom + h / 2, z + side);
      this.box('glassEdge', t, t, d, x, top, z);
      this.box('metal', 0.026, 0.034, d + 0.026, x, bottom + 0.017, z);
    }
    for (const side of [-d / 2, d / 2]) {
      this.box('glassEdge', w, t, t, 0, top, z + side);
      this.box('metal', w, 0.034, 0.026, 0, bottom + 0.017, z + side);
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

const ON_WALL = { y: 0.9, z: 0.035 };
const ON_PLINTH = { y: 0.6, z: 1.105 };

/** Digital panel for JavaScript and TypeScript. */
function screenModel(): ExhibitModel {
  return new ModelBuilder()
    .box('gap', 1.3, 0.9, 0.06, 0, 1.78, 0.03)
    .soft('metal', 1.78, 1.34, 0.05, 0, 1.78, 0.085, 0.014)
    .add('screen', new THREE.PlaneGeometry(1.7, 1.26), 0, 1.78, 0.1115)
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
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 96, 0.05, 14);
  };
  return new ModelBuilder()
    .plinth(0.95)
    .add('metal', new THREE.CylinderGeometry(0.4, 0.4, 0.03, 56), 0, 0.965, 0.68)
    .add('brass', ribbon(0), 0, 1.06, 0.68)
    .add('steel', ribbon(Math.PI), 0, 1.06, 0.68)
    .add('glass', new THREE.CylinderGeometry(0.38, 0.38, 1.15, 40, 1, true), 0, 1.56, 0.68)
    .add('glassEdge', new THREE.TorusGeometry(0.38, 0.007, 8, 56).rotateX(Math.PI / 2), 0, 2.135, 0.68)
    .add('metal', new THREE.TorusGeometry(0.385, 0.014, 8, 56).rotateX(Math.PI / 2), 0, 0.992, 0.68)
    .build(ON_PLINTH);
}

/** Dark basalt stele with inlaid lines for other languages. */
function steleModel(): ExhibitModel {
  const model = new ModelBuilder()
    .soft('stone', 1.24, 0.12, 0.62, 0, 0.06, 0.42)
    .soft('slate', 1.06, 2.14, 0.2, 0, 1.19, 0.42, 0.016);
  const lengths = [0.62, 0.44, 0.7, 0.3, 0.54, 0.66, 0.38, 0.58, 0.46, 0.24];
  lengths.forEach((length, i) => {
    const indent = [0, 0.1, 0.1, 0.2, 0.2, 0.1, 0.1, 0, 0.1, 0][i] ?? 0;
    const material = i === 3 ? 'accent' : 'brass';
    model.box(material, length, 0.022, 0.012, -0.4 + indent + length / 2, 2.1 - i * 0.1, 0.521);
  });
  return model.build({ y: 0.82, z: 0.535 });
}

/** Fanned fins for style sheets. */
function finsModel(): ExhibitModel {
  const model = new ModelBuilder().plinth(0.95);
  const materials: MaterialKey[] = ['brass', 'wood', 'paper', 'steel', 'enamel', 'slate', 'metal'];
  materials.forEach((material, i) => {
    const angle = ((i - 3) / 3) * 0.62;
    const fin = new RoundedBoxGeometry(0.125, 1.12, 0.014, 1, 0.005);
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

/** Framed print with a deep mat for images. */
function pictureModel(): ExhibitModel {
  return new ModelBuilder()
    .box('paper', 1.76, 1.42, 0.02, 0, 1.86, 0.035)
    .frame(1.84, 1.5, 0.034, 0.075, 1.86, 0.0475, 'wood')
    .frame(1.43, 1.12, 0.012, 0.012, 1.86, 0.05, 'paper')
    .add('artwork', new THREE.PlaneGeometry(1.41, 1.1), 0, 1.86, 0.047)
    .build(ON_WALL);
}

/** Rail with key and value plates for configuration and data. */
function tilesModel(): ExhibitModel {
  const model = new ModelBuilder()
    .box('gap', 1.36, 1.36, 0.03, 0, 1.85, 0.015)
    .soft('slate', 1.6, 1.56, 0.035, 0, 1.85, 0.05, 0.01);
  const widths = [0.72, 0.5, 0.86, 0.62, 0.4, 0.74, 0.56];
  widths.forEach((width, row) => {
    const y = 2.47 - row * 0.207;
    model.soft('brass', 0.34, 0.135, 0.03, -0.52, y, 0.08, 0.007);
    model.soft(row === 2 ? 'enamel' : 'steel', width, 0.135, 0.018, -0.3 + width / 2, y, 0.075, 0.005);
  });
  return model.build(ON_WALL);
}

/** Grid of test specimens on pins for test files. */
function specimenModel(): ExhibitModel {
  const model = new ModelBuilder().plinth(0.95).soft('slate', 0.94, 0.035, 0.58, 0, 0.968, 0.68, 0.006);
  for (let row = 0; row < 3; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      const x = -0.36 + column * 0.24;
      const height = 0.16 + row * 0.19;
      const z = 0.86 - row * 0.18;
      model.add('steel', new THREE.CylinderGeometry(0.008, 0.008, height, 8), x, 0.99 + height / 2, z);
      const sample =
        (row * 4 + column) % 5 === 2
          ? new THREE.OctahedronGeometry(0.078)
          : new THREE.SphereGeometry(0.062, 24, 16);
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
  const model = new ModelBuilder().soft('metal', 1.7, 1.9, 0.6, 0, 0.95, 0.3);
  for (let row = 0; row < 6; row += 1) {
    for (const x of [-0.41, 0.41]) {
      model.soft('wood', 0.78, 0.26, 0.03, x, 0.22 + row * 0.295, 0.61);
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
