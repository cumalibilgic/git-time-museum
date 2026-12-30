import * as THREE from 'three';
import type { MuseumTheme } from '../theme.ts';

/** Image-based light of an abstract gallery: bright laylight, soft walls, warm floor. */
export function createEnvironment(renderer: THREE.WebGLRenderer, theme: MuseumTheme): THREE.Texture {
  const scene = new THREE.Scene();
  const panel = (
    color: string,
    strength: number,
    size: readonly [number, number, number],
    position: readonly [number, number, number],
  ): void => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(...size),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(strength),
        side: THREE.DoubleSide,
      }),
    );
    mesh.position.set(...position);
    scene.add(mesh);
  };
  const { surfaces, light } = theme;
  panel(surfaces.concrete, 0.6, [12, 0.1, 24], [0, 3, 0]);
  panel(surfaces.floor, 0.34, [12, 0.1, 24], [0, -2, 0]);
  panel(surfaces.concrete, 0.52, [0.1, 5, 24], [-6, 0.5, 0]);
  panel(surfaces.concrete, 0.52, [0.1, 5, 24], [6, 0.5, 0]);
  panel(surfaces.concrete, 0.44, [12, 5, 0.1], [0, 0.5, -12]);
  panel(light.sky, 1.2, [12, 5, 0.1], [0, 0.5, 12]);
  panel(light.daylight, 7, [2.6, 0.05, 20], [0, 2.9, 0]);
  for (let z = -10; z <= 10; z += 4) {
    panel(light.spot, 9, [0.35, 0.05, 0.35], [-4, 2.8, z]);
    panel(light.spot, 9, [0.35, 0.05, 0.35], [4, 2.8, z]);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const { texture } = generator.fromScene(scene, 0.02);
  generator.dispose();
  scene.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      (child.geometry as THREE.BufferGeometry).dispose();
      (child.material as THREE.Material).dispose();
    }
  });
  return texture;
}
