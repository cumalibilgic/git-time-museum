import * as THREE from 'three';
import { createRandom, tileableNoise } from './noise.ts';

/** Colour is stored as a multiplier around white; the theme supplies the hue. */
export interface SurfaceTextures {
  readonly map: THREE.Texture;
  readonly normalMap: THREE.Texture;
  readonly roughnessMap: THREE.Texture;
}

interface SurfaceFields {
  readonly size: number;
  /** Texture size in metres; geometry UVs are metres as well. */
  readonly metres: number;
  readonly tone: Float32Array;
  readonly height: Float32Array;
  readonly roughness: Float32Array;
  readonly bump: number;
}

function toTexture(
  size: number,
  metres: number,
  colorSpace: THREE.ColorSpace,
  pixel: (index: number, target: Uint8ClampedArray, offset: number) => void,
): THREE.DataTexture {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i += 1) {
    data[i * 4 + 3] = 255;
    pixel(i, data, i * 4);
  }
  const texture = new THREE.DataTexture(new Uint8Array(data.buffer), size, size);
  texture.colorSpace = colorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.repeat.setScalar(1 / metres);
  texture.needsUpdate = true;
  return texture;
}

function build({ size, metres, tone, height, roughness, bump }: SurfaceFields): SurfaceTextures {
  // Every texture size is a power of two, so a mask wraps around the edges.
  const last = size - 1;
  return {
    map: toTexture(size, metres, THREE.SRGBColorSpace, (i, target, offset) => {
      target[offset] = target[offset + 1] = target[offset + 2] = (tone[i] ?? 1) * 255;
    }),
    normalMap: toTexture(size, metres, THREE.NoColorSpace, (i, target, offset) => {
      const x = i & last;
      const row = i - x;
      const above = (row - size) & (size * size - 1);
      const below = (row + size) & (size * size - 1);
      const dx = ((height[row + ((x - 1) & last)] ?? 0) - (height[row + ((x + 1) & last)] ?? 0)) * bump;
      const dy = ((height[above + x] ?? 0) - (height[below + x] ?? 0)) * bump;
      const length = Math.sqrt(dx * dx + dy * dy + 1);
      target[offset] = (dx / length) * 127.5 + 127.5;
      target[offset + 1] = (dy / length) * 127.5 + 127.5;
      target[offset + 2] = (1 / length) * 127.5 + 127.5;
    }),
    roughnessMap: toTexture(size, metres, THREE.NoColorSpace, (i, target, offset) => {
      target[offset + 1] = (roughness[i] ?? 1) * 255;
    }),
  };
}

/** Distance to the closest line of a grid, in cells. */
function gridDistance(value: number, cells: number): number {
  const t = value * cells;
  return Math.abs(t - Math.round(t)) / cells;
}

/** `Math.hypot` is several times slower, which matters once per pixel. */
const distance = (x: number, y: number): number => Math.sqrt(x * x + y * y);

/** Fair-faced concrete with formwork joints and tie holes, 2.6 m per panel. */
export function createConcrete(size: number): SurfaceTextures {
  const clouds = tileableNoise(size, 4, 5, 11);
  const grain = tileableNoise(size, 64, 2, 23);
  const streaks = tileableNoise(size, 24, 2, 31, 0.2);
  const tone = new Float32Array(size * size);
  const height = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);
  const random = createRandom(7);
  const pores = Array.from({ length: 42 }, () => [random(), random(), 0.0007 + random() * 0.0015]);
  for (let i = 0; i < tone.length; i += 1) {
    const u = (i % size) / size;
    const v = Math.floor(i / size) / size;
    const cloud = clouds[i] ?? 0;
    const fine = grain[i] ?? 0;
    const joint = Math.min(gridDistance(u, 1), gridDistance(v, 2));
    const groove = Math.max(0, 1 - joint / 0.0032);
    const hole = distance(gridDistance(u - 0.18, 1), gridDistance(v - 0.25, 2));
    const other = distance(gridDistance(u - 0.82, 1), gridDistance(v - 0.25, 2));
    const tie = Math.max(0, 1 - Math.min(hole, other) / 0.0075);
    tone[i] =
      0.86 + (cloud - 0.5) * 0.24 + (fine - 0.5) * 0.06 + ((streaks[i] ?? 0) - 0.5) * 0.05 -
      groove * 0.34 - Math.min(1, tie * 1.6) * 0.32;
    height[i] = 0.5 + (cloud - 0.5) * 0.1 + fine * 0.06 - groove * 0.5 - Math.min(1, tie * 2) * 0.5;
    roughness[i] = 0.82 + (cloud - 0.5) * 0.2;
  }
  for (const [x = 0, y = 0, radius = 0] of pores) {
    const reach = Math.ceil(radius * size);
    for (let dy = -reach; dy <= reach; dy += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        if (Math.hypot(dx, dy) > reach) continue;
        const px = (Math.floor(x * size) + dx + size) % size;
        const py = (Math.floor(y * size) + dy + size) % size;
        const index = py * size + px;
        tone[index] = (tone[index] ?? 1) - 0.12;
        height[index] = (height[index] ?? 0) - 0.1;
      }
    }
  }
  return build({ size, metres: 2.6, tone, height, roughness, bump: 2.1 });
}

/** Honed limestone slabs (1.3 m) with fine fossil-like inclusions. */
export function createStoneFloor(size: number): SurfaceTextures {
  const clouds = tileableNoise(size, 5, 5, 41);
  const chips = tileableNoise(size, 90, 1, 53);
  const veins = tileableNoise(size, 6, 4, 67);
  const tone = new Float32Array(size * size);
  const height = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);
  const slabs = [0.0, -0.035, 0.03, -0.012];
  for (let i = 0; i < tone.length; i += 1) {
    const u = (i % size) / size;
    const v = Math.floor(i / size) / size;
    const joint = Math.min(gridDistance(u, 2), gridDistance(v, 2));
    const groove = Math.max(0, 1 - joint / 0.0022);
    const slab = slabs[(u < 0.5 ? 0 : 1) + (v < 0.5 ? 0 : 2)] ?? 0;
    const chip = (chips[i] ?? 0) > 0.8 ? 0.07 : (chips[i] ?? 0) < 0.17 ? -0.08 : 0;
    const vein = Math.max(0, 1 - Math.abs((veins[i] ?? 0) - 0.5) * 26) * 0.05;
    tone[i] = 0.87 + slab + ((clouds[i] ?? 0) - 0.5) * 0.17 + chip - vein - groove * 0.36;
    height[i] = 0.5 - groove * 0.4;
    roughness[i] = 0.36 + ((clouds[i] ?? 0) - 0.5) * 0.22 + groove * 0.4;
  }
  return build({ size, metres: 2.6, tone, height, roughness, bump: 1.6 });
}

export function createPlaster(size: number): SurfaceTextures {
  const clouds = tileableNoise(size, 6, 4, 71);
  const grain = tileableNoise(size, 80, 2, 73);
  const tone = clouds.map((value, i) => 0.93 + (value - 0.5) * 0.08 + ((grain[i] ?? 0) - 0.5) * 0.04);
  const roughness = clouds.map((value) => 0.9 + (value - 0.5) * 0.1);
  return build({ size, metres: 2, tone, height: grain, roughness, bump: 0.5 });
}

export function createWood(size: number): SurfaceTextures {
  const fibres = tileableNoise(size, 6, 5, 83, 1 / 14);
  const pores = tileableNoise(size, 40, 2, 89, 1 / 10);
  const tone = fibres.map(
    (value, i) => 0.82 + (value - 0.5) * 0.55 - ((pores[i] ?? 0) > 0.68 ? 0.1 : 0),
  );
  const roughness = fibres.map((value) => 0.52 + (value - 0.5) * 0.3);
  return build({ size, metres: 0.9, tone, height: pores, roughness, bump: 0.6 });
}

export function createBrushedMetal(size: number): SurfaceTextures {
  const lines = tileableNoise(size, 3, 6, 97, 1 / 40);
  const tone = lines.map((value) => 0.9 + (value - 0.5) * 0.2);
  const roughness = lines.map((value) => 0.4 + (value - 0.5) * 0.35);
  return build({ size, metres: 0.8, tone, height: lines, roughness, bump: 0.25 });
}
