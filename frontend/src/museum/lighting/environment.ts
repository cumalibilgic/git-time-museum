import * as THREE from 'three';
import type { MuseumTheme } from '../theme.ts';

/** Image-based light of an abstract gallery: bright laylight, soft walls, warm floor. */
export function createEnvironment(renderer: THREE.WebGLRenderer, theme: MuseumTheme): THREE.WebGLRenderTarget {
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
  panel(surfaces.ceiling, 0.62, [12, 0.1, 24], [0, 3, 0]);
  panel(surfaces.floor, 0.5, [12, 0.1, 24], [0, -2, 0]);
  panel(surfaces.wall, 0.56, [0.1, 5, 24], [-6, 0.5, 0]);
  panel(surfaces.wall, 0.56, [0.1, 5, 24], [6, 0.5, 0]);
  panel(surfaces.feature, 0.5, [12, 5, 0.1], [0, 0.5, -12]);
  panel(light.sky, 1.3, [12, 5, 0.1], [0, 0.5, 12]);
  // Blades between the panes give metal and glass something to reflect.
  for (let z = -9; z <= 9; z += 2) panel(light.sky, 6.5, [2.8, 0.05, 1.5], [0, 2.9, z]);
  for (let z = -10; z <= 10; z += 4) {
    panel(light.spot, 9, [0.35, 0.05, 0.35], [-4, 2.8, z]);
    panel(light.spot, 9, [0.35, 0.05, 0.35], [4, 2.8, z]);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.02);
  generator.dispose();
  scene.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      (child.geometry as THREE.BufferGeometry).dispose();
      (child.material as THREE.Material).dispose();
    }
  });
  return target;
}
