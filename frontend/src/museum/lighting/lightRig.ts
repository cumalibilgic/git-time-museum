import * as THREE from 'three';
import type { Rect } from '../layout/geometry.ts';
import type { MuseumTheme } from '../theme.ts';

const SUN_OFFSET = new THREE.Vector3(6.4, 13, 4.4);
const INTERIOR_REACH = 30;
const FILL = 0.62;

/**
 * Daylight falling through the laylights. One shadow map follows the visitor in
 * coarse steps and is only redrawn when something in the room has changed.
 */
export class LightRig extends THREE.Group {
  readonly #sun: THREE.DirectionalLight;
  readonly #fill: THREE.HemisphereLight;
  #anchor = new THREE.Vector2(Number.POSITIVE_INFINITY, 0);

  constructor(theme: MuseumTheme) {
    super();
    this.#fill = new THREE.HemisphereLight(theme.light.sky, theme.surfaces.wall, FILL);
    this.#sun = new THREE.DirectionalLight(theme.light.daylight, 3.3);
    this.#sun.shadow.bias = -0.0004;
    this.#sun.shadow.normalBias = 0.03;
    this.#sun.shadow.radius = 4;
    this.#sun.shadow.autoUpdate = false;
    this.add(this.#fill, this.#sun, this.#sun.target);
  }

  configure(shadowMapSize: number): void {
    // Without shadows the sun would shine through walls, so it is switched off.
    this.#sun.visible = shadowMapSize > 0;
    this.#sun.castShadow = shadowMapSize > 0;
    this.#fill.intensity = shadowMapSize > 0 ? FILL : 1.25;
    this.#sun.shadow.mapSize.setScalar(shadowMapSize || 1);
    this.#sun.shadow.map?.dispose();
    this.#sun.shadow.map = null;
    this.requestShadowUpdate();
  }

  requestShadowUpdate(): void {
    this.#sun.shadow.needsUpdate = true;
  }

  follow(x: number, z: number): void {
    if (Math.hypot(x - this.#anchor.x, z - this.#anchor.y) < 5) return;
    this.#anchor.set(x, z);
    this.#aim(x, z, INTERIOR_REACH);
  }

  coverBuilding(bounds: Rect): void {
    this.#anchor.set(Number.POSITIVE_INFINITY, 0);
    const reach = Math.hypot(bounds.x1 - bounds.x0, bounds.z1 - bounds.z0) / 2 + 6;
    this.#aim((bounds.x0 + bounds.x1) / 2, (bounds.z0 + bounds.z1) / 2, reach);
  }

  #aim(x: number, z: number, reach: number): void {
    const { camera } = this.#sun.shadow;
    camera.left = camera.bottom = -reach;
    camera.right = camera.top = reach;
    camera.near = 1;
    camera.far = reach * 2 + 40;
    camera.updateProjectionMatrix();
    this.#sun.target.position.set(x, 0, z);
    this.#sun.position
      .copy(SUN_OFFSET)
      .setLength(reach + 16)
      .add(this.#sun.target.position);
    this.requestShadowUpdate();
  }

  override dispose(): void {
    this.#sun.dispose();
    this.#fill.dispose();
  }
}
