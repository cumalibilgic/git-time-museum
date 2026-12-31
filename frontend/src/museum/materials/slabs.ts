import * as THREE from 'three';

export interface SlabOptions {
  /** Size of one slab in metres. */
  readonly width: number;
  readonly height: number;
  /** Width of the joint in metres. */
  readonly joint: number;
  /** Difference in brightness between neighbouring slabs, 0..1. */
  readonly variation: number;
  /** Moves every second row by half a slab. */
  readonly bond?: boolean;
  /** Size of the surface texture in metres. */
  readonly metres: number;
  /**
   * Leaves the texture continuous and draws only joints and tones. Reading it
   * with own gradients doubles the time of a frame without a graphics card.
   */
  readonly isPlain?: boolean;
}

const sampleSlab = (chunk: string, map: string, uv: string): string =>
  chunk.replace(`texture2D( ${map}, ${uv} )`, `textureGrad( ${map}, slabUv, slabDx, slabDy )`);

/**
 * Cuts a continuous stone texture into slabs. Every slab takes another part of
 * the texture and has its own tone, so that long walls never show a repeating
 * pattern. Joints are computed, which keeps them sharp up close and calm far away.
 */
export function laySlabs(material: THREE.MeshStandardMaterial, options: SlabOptions): void {
  const uniforms = {
    slabSize: { value: new THREE.Vector2(options.width, options.height) },
    slabJoint: { value: options.joint },
    slabVariation: { value: options.variation },
    slabBond: { value: options.bond ? 0.5 : 0 },
    slabMetres: { value: options.metres },
  };
  const sampled = options.isPlain ? (chunk: string): string => chunk : sampleSlab;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSlabSeed;')
      .replace(
        '#include <uv_vertex>',
        '#include <uv_vertex>\nvSlabSeed = floor(modelMatrix[3].xz * 3.0 + normal.xz * 5.0 + 0.5);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec2 slabSize;
        uniform float slabJoint;
        uniform float slabVariation;
        uniform float slabBond;
        uniform float slabMetres;
        varying vec2 vSlabSeed;
        float slabHash(vec2 p) {
          vec3 q = fract(vec3(p.xyx) * 0.1031);
          q += dot(q, q.yzx + 33.33);
          return fract((q.x + q.y) * q.z);
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `vec2 slabPlace = vMapUv * slabMetres;
        float slabRow = floor(slabPlace.y / slabSize.y);
        slabPlace.x += mod(slabRow, 2.0) * slabBond * slabSize.x;
        vec2 slabCell = vec2(floor(slabPlace.x / slabSize.x), slabRow);
        vec2 slabInside = slabPlace - slabCell * slabSize;
        vec2 slabNear = min(slabInside, slabSize - slabInside);
        vec2 slabPixel = max(fwidth(vMapUv * slabMetres), vec2(1e-5));
        vec2 slabLines = (1.0 - smoothstep(vec2(0.0), slabPixel, slabNear - slabJoint * 0.5))
          * min(vec2(1.0), slabJoint / slabPixel);
        float slabGroove = max(slabLines.x, slabLines.y);
        vec2 slabKey = slabCell + vSlabSeed + 200.0;
        vec2 slabUv = vMapUv + vec2(slabHash(slabKey), slabHash(slabKey + 17.0));
        vec2 slabDx = dFdx(vMapUv);
        vec2 slabDy = dFdy(vMapUv);
        float slabTone = slabHash(slabKey + 41.0) - 0.5;
        ${sampled(THREE.ShaderChunk.map_fragment, 'map', 'vMapUv')}
        diffuseColor.rgb *= (1.0 + slabTone * slabVariation)
          * (vec3(1.0) + vec3(0.02, 0.0, -0.025) * (slabHash(slabKey + 73.0) - 0.5))
          * mix(1.0, 0.36, slabGroove);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `${sampled(THREE.ShaderChunk.roughnessmap_fragment, 'roughnessMap', 'vRoughnessMapUv')}
        roughnessFactor = min(1.0, roughnessFactor + slabTone * 0.08 + slabGroove * 0.4);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        sampled(THREE.ShaderChunk.normal_fragment_maps, 'normalMap', 'vNormalMapUv'),
      );
  };
  material.customProgramCacheKey = () => (options.isPlain ? 'plain-slabs' : 'slabs');
}
