import * as THREE from 'three';
import type { MuseumTheme } from '../theme.ts';
import {
  paintArtworks,
  paintCodeScreens,
  paintPages,
  paintSoftSpot,
  paintWallWash,
} from './paintedTextures.ts';
import {
  createBrushedMetal,
  createConcrete,
  createPlaster,
  createStoneFloor,
  createWood,
} from './surfaceTextures.ts';

export type MaterialKey =
  | 'concrete'
  | 'floor'
  | 'ceiling'
  | 'feature'
  | 'metal'
  | 'steel'
  | 'wood'
  | 'stone'
  | 'paper'
  | 'pages'
  | 'brass'
  | 'enamel'
  | 'glass'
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

/** Creates every shared material once. `detail` is the size of the surface textures. */
export function createMaterialLibrary(theme: MuseumTheme, detail: 256 | 512 | 1024): MaterialLibrary {
  const { surfaces, light } = theme;
  const small = Math.min(512, detail) as 256 | 512;
  const concrete = createConcrete(detail);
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
    concrete: standard({ color: surfaces.concrete, vertexColors: true, ...concrete }),
    floor: standard({ color: surfaces.floor, vertexColors: true, ...floor }),
    ceiling: standard({ color: surfaces.ceiling, vertexColors: true, ...plaster }),
    feature: standard({
      color: surfaces.feature,
      vertexColors: true,
      ...plaster,
      normalScale: new THREE.Vector2(0.25, 0.25),
    }),
    metal: standard({ color: surfaces.metal, metalness: 0.75, ...metal }),
    steel: standard({ color: '#a9adab', metalness: 0.95, ...metal }),
    wood: standard({ color: surfaces.wood, ...wood }),
    stone: standard({
      color: surfaces.stone,
      ...plaster,
      roughness: 0.75,
      normalScale: new THREE.Vector2(0.3, 0.3),
    }),
    paper: standard({ color: surfaces.paper, roughness: 0.92 }),
    pages: standard({ map: paintPages(theme), color: '#c9c3b6', roughness: 0.95 }),
    brass: standard({ color: surfaces.brass, metalness: 0.95, roughness: 0.3 }),
    enamel: standard({ color: light.accent, roughness: 0.22, metalness: 0.1 }),
    glass: new THREE.MeshStandardMaterial({
      color: '#e6f3f1',
      transparent: true,
      opacity: 0.13,
      roughness: 0.04,
      metalness: 0,
      envMapIntensity: 2.4,
      depthWrite: false,
    }),
    accent: glow(light.accent, 1.5),
    laylight: glow(light.daylight, 1.75),
    sky: glow(light.sky, 1.35),
    lamp: glow(light.spot, 3),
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
      color: new THREE.Color(light.spot).multiplyScalar(0.5),
    }),
    pool: decal({ map: spot, blending: THREE.AdditiveBlending, color: light.spot, opacity: 0.17 }),
    contact: decal({ map: spot, color: '#000000', opacity: 0.62 }),
  };
  varyByInstance(materials.screen);
  varyByInstance(materials.artwork);

  return {
    ...materials,
    dispose(): void {
      for (const material of Object.values(materials)) {
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) value.dispose();
        }
        material.dispose();
      }
    },
  };
}
