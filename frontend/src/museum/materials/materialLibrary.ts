import * as THREE from 'three';
import type { MuseumTheme } from '../theme.ts';
import {
  paintArtworks,
  paintCodeScreens,
  paintPages,
  paintSoftSpot,
  paintSkylight,
  paintWallWash,
} from './paintedTextures.ts';
import {
  createBrushedMetal,
  createConcrete,
  createLimestone,
  createPlaster,
  createStoneFloor,
  createWood,
} from './surfaceTextures.ts';
import { laySlabs } from './slabs.ts';

export type MaterialKey =
  | 'wall'
  | 'cut'
  | 'gap'
  | 'concrete'
  | 'floor'
  | 'ceiling'
  | 'feature'
  | 'metal'
  | 'steel'
  | 'wood'
  | 'stone'
  | 'slate'
  | 'paper'
  | 'pages'
  | 'brass'
  | 'enamel'
  | 'glass'
  | 'glassEdge'
  | 'accent'
  | 'laylight'
  | 'sky'
  | 'lamp'
  | 'screen'
  | 'artwork'
  | 'wash'
  | 'pool'
  | 'contact';

export type MaterialLibrary = Readonly<Record<MaterialKey, THREE.Material>> & {
  dispose(): void;
};

/** Picks one of four motifs per instance, based on where the exhibit stands. */
function varyByInstance(material: THREE.Material): void {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
      #ifdef USE_INSTANCING
        float motif = floor(fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.219) * 4.0);
        #ifdef USE_MAP
          vMapUv.x = (vMapUv.x + motif) * 0.25;
        #endif
        #ifdef USE_EMISSIVEMAP
          vEmissiveMapUv.x = (vEmissiveMapUv.x + motif) * 0.25;
        #endif
      #endif`,
    );
  };
  material.customProgramCacheKey = () => 'motif-per-instance';
}

/** Clear when seen from the front, reflective at grazing angles and in highlights. */
function reflectAtGrazingAngles(material: THREE.Material): void {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float glassRim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
      vec3 glassShine = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
      diffuseColor.a = clamp(diffuseColor.a + glassRim * 0.34 + luminance(glassShine) * 0.4, 0.0, 0.8);
      #include <opaque_fragment>`,
    );
  };
  material.customProgramCacheKey = () => 'glass';
}

const texturesOf = (material: THREE.Material): THREE.Texture[] =>
  Object.values(material).filter((value) => value instanceof THREE.Texture);

/** Creates every shared material once. `detail` is the size of the surface textures. */
export function createMaterialLibrary(theme: MuseumTheme, detail: 256 | 512 | 1024): MaterialLibrary {
  const { surfaces, light } = theme;
  const small = Math.min(512, detail) as 256 | 512;
  const concrete = createConcrete(detail);
  const limestone = createLimestone(detail);
  const floor = createStoneFloor(detail);
  const plaster = createPlaster(small);
  const wood = createWood(small);
  const metal = createBrushedMetal(256);
  const screens = paintCodeScreens(theme);
  const spot = paintSoftSpot();
  const standard = (parameters: THREE.MeshStandardMaterialParameters) =>
    new THREE.MeshStandardMaterial(parameters);
  const glow = (color: string, strength: number) =>
    new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength) });
  const decal = (parameters: THREE.MeshBasicMaterialParameters) =>
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, ...parameters });

  const materials: Record<MaterialKey, THREE.Material> = {
    wall: standard({ color: surfaces.wall, vertexColors: true, ...limestone }),
    gap: standard({ color: '#121617', roughness: 0.9, envMapIntensity: 0.4 }),
    cut: standard({ color: surfaces.feature, roughness: 0.9 }),
    concrete: standard({ color: surfaces.concrete, vertexColors: true, ...concrete }),
    floor: standard({ color: surfaces.floor, vertexColors: true, ...floor }),
    ceiling: standard({
      color: surfaces.ceiling,
      vertexColors: true,
      ...plaster,
      // Light that the bright floor sends back up.
      emissive: surfaces.wall,
      emissiveIntensity: 0.13,
    }),
    feature: standard({
      color: surfaces.feature,
      vertexColors: true,
      ...limestone,
      roughness: 0.82,
      normalScale: new THREE.Vector2(0.55, 0.55),
    }),
    metal: standard({ color: surfaces.metal, metalness: 0.62, ...metal }),
    steel: standard({ color: '#b4b8b6', metalness: 0.92, ...metal }),
    wood: standard({ color: surfaces.wood, ...wood }),
    stone: standard({
      color: surfaces.stone,
      ...plaster,
      roughness: 0.75,
      normalScale: new THREE.Vector2(0.3, 0.3),
    }),
    slate: standard({
      color: '#39444a',
      ...plaster,
      roughness: 0.62,
      normalScale: new THREE.Vector2(0.5, 0.5),
    }),
    paper: standard({ color: surfaces.paper, roughness: 0.92 }),
    pages: standard({ map: paintPages(theme), color: '#c9c3b6', roughness: 0.95 }),
    brass: standard({ color: surfaces.brass, metalness: 0.92, roughness: 0.34 }),
    enamel: standard({ color: light.accent, roughness: 0.22, metalness: 0.1 }),
    glass: new THREE.MeshStandardMaterial({
      color: '#dcebe8',
      transparent: true,
      opacity: 0.045,
      roughness: 0.04,
      metalness: 0,
      envMapIntensity: 1.7,
      depthWrite: false,
    }),
    glassEdge: standard({
      color: '#a8cdc6',
      roughness: 0.18,
      metalness: 0.1,
      emissive: '#7fb5ac',
      emissiveIntensity: 0.12,
    }),
    accent: glow(light.accent, 1.25),
    laylight: new THREE.MeshBasicMaterial({
      map: paintSkylight(),
      color: new THREE.Color(light.sky).multiplyScalar(1.5),
    }),
    sky: glow(light.sky, 1.35),
    lamp: glow(light.spot, 2.6),
    screen: standard({
      color: '#000000',
      roughness: 0.18,
      emissive: '#ffffff',
      emissiveMap: screens,
      emissiveIntensity: 1.15,
    }),
    artwork: standard({ map: paintArtworks(), roughness: 0.8 }),
    wash: decal({
      map: paintWallWash(),
      blending: THREE.AdditiveBlending,
      color: new THREE.Color(light.spot).multiplyScalar(0.46),
    }),
    pool: decal({ map: spot, blending: THREE.AdditiveBlending, color: light.spot, opacity: 0.12 }),
    contact: decal({ map: spot, color: '#0c0b09', opacity: 0.5 }),
  };
  const isPlain = detail === 256;
  const shared = { metres: 2.6, isPlain };
  laySlabs(materials.wall as THREE.MeshStandardMaterial, {
    width: 2.6, height: 1.3, joint: 0.007, variation: 0.09, bond: true, ...shared,
  });
  laySlabs(materials.feature as THREE.MeshStandardMaterial, {
    width: 1.3, height: 2.6, joint: 0.009, variation: 0.2, ...shared,
  });
  laySlabs(materials.floor as THREE.MeshStandardMaterial, {
    width: 1.3, height: 1.3, joint: 0.005, variation: 0.11, ...shared,
  });
  reflectAtGrazingAngles(materials.glass);
  varyByInstance(materials.screen);
  varyByInstance(materials.artwork);
  if (isPlain) {
    // Sharp textures at grazing angles are the most expensive part without a graphics card.
    for (const texture of Object.values(materials).flatMap(texturesOf)) texture.anisotropy = 2;
  }

  return {
    ...materials,
    dispose(): void {
      for (const material of Object.values(materials)) {
        for (const texture of texturesOf(material)) texture.dispose();
        material.dispose();
      }
    },
  };
}
