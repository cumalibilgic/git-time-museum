import * as THREE from 'three';
import { tileableNoise } from './noise.ts';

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

/** Cast concrete for pillars and beams: soft clouds, fine grain and a few pores. */
export function createConcrete(size: number): SurfaceTextures {
  const clouds = tileableNoise(size, 4, 5, 11);
  const grain = tileableNoise(size, 64, 2, 23);
  const pores = tileableNoise(size, 44, 1, 29);
  const tone = new Float32Array(size * size);
  const height = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);
  for (let i = 0; i < tone.length; i += 1) {
    const cloud = (clouds[i] ?? 0) - 0.5;
    const fine = (grain[i] ?? 0) - 0.5;
    const pore = Math.max(0, (pores[i] ?? 0) - 0.93) * 8;
    tone[i] = 0.91 + cloud * 0.16 + fine * 0.05 - pore * 0.2;
    height[i] = 0.5 + cloud * 0.1 + fine * 0.06 - pore * 0.3;
    roughness[i] = 0.84 + cloud * 0.16;
  }
  return build({ size, metres: 2.6, tone, height, roughness, bump: 2 });
}

/** Light limestone with sediment layers and small open pores, for the walls. */
export function createLimestone(size: number): SurfaceTextures {
  const layers = tileableNoise(size, 2, 6, 131, 1 / 5);
  const clouds = tileableNoise(size, 3, 5, 137);
  const grain = tileableNoise(size, 72, 2, 139);
  const pores = tileableNoise(size, 26, 2, 149, 1 / 2);
  const tone = new Float32Array(size * size);
  const height = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);
  for (let i = 0; i < tone.length; i += 1) {
    const layer = (layers[i] ?? 0) - 0.5;
    const cloud = (clouds[i] ?? 0) - 0.5;
    const fine = (grain[i] ?? 0) - 0.5;
    const pore = Math.min(1, Math.max(0, (pores[i] ?? 0) - 0.76) * 9);
    tone[i] = 0.92 + layer * 0.13 + cloud * 0.09 + fine * 0.035 - pore * 0.07;
    height[i] = 0.5 + layer * 0.08 + fine * 0.05 - pore * 0.16;
    roughness[i] = 0.7 + cloud * 0.16 + pore * 0.2;
  }
  return build({ size, metres: 2.6, tone, height, roughness, bump: 1.7 });
}

/** Honed grey limestone with small inclusions and pale veins, for the floor. */
export function createStoneFloor(size: number): SurfaceTextures {
  const clouds = tileableNoise(size, 4, 5, 41);
  const chips = tileableNoise(size, 90, 1, 53);
  const veins = tileableNoise(size, 3, 5, 67);
  const tone = new Float32Array(size * size);
  const height = new Float32Array(size * size);
  const roughness = new Float32Array(size * size);
  for (let i = 0; i < tone.length; i += 1) {
    const cloud = (clouds[i] ?? 0) - 0.5;
    const chip = (chips[i] ?? 0) > 0.8 ? 0.05 : (chips[i] ?? 0) < 0.17 ? -0.06 : 0;
    const vein = Math.max(0, 1 - Math.abs((veins[i] ?? 0) - 0.5) * 34);
    tone[i] = 0.88 + cloud * 0.18 + chip + vein * 0.06;
    height[i] = 0.5 + cloud * 0.05;
    roughness[i] = 0.34 + cloud * 0.3 + vein * 0.06;
  }
  return build({ size, metres: 2.6, tone, height, roughness, bump: 0.8 });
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
