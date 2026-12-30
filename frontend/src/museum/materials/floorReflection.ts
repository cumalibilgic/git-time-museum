import * as THREE from 'three';

/**
 * Planar reflection for polished floors. All floors share the height zero, so
 * one mirrored render serves the whole building. The result is blurred through
 * its mipmaps and fades in at grazing angles, like honed stone.
 */
export class FloorReflection {
  readonly #target: THREE.WebGLRenderTarget;
  readonly #camera = new THREE.PerspectiveCamera();
  readonly #uniforms = {
    reflectionMap: { value: null as THREE.Texture | null },
    reflectionMatrix: { value: new THREE.Matrix4() },
    reflectionStrength: { value: 0 },
  };

  constructor(floor: THREE.Material) {
    this.#target = new THREE.WebGLRenderTarget(512, 512, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    this.#uniforms.reflectionMap.value = this.#target.texture;
    floor.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.#uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform mat4 reflectionMatrix;\nvarying vec4 vReflection;',
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vReflection = reflectionMatrix * modelMatrix * vec4(transformed, 1.0);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D reflectionMap;
          uniform float reflectionStrength;
          varying vec4 vReflection;`,
        )
        .replace(
          '#include <opaque_fragment>',
          `if (reflectionStrength > 0.0) {
            vec2 mirrorUv = vReflection.xy / vReflection.w + (normal.xz - vec2(0.0)) * 0.004;
            float level = 1.6 + roughnessFactor * 4.2;
            vec2 texel = vec2(1.0) / vec2(textureSize(reflectionMap, 0)) * exp2(level) * 0.45;
            vec3 mirror = textureLod(reflectionMap, mirrorUv, level).rgb * 0.36
              + textureLod(reflectionMap, mirrorUv + vec2(texel.x, 0.0), level).rgb * 0.16
              + textureLod(reflectionMap, mirrorUv - vec2(texel.x, 0.0), level).rgb * 0.16
              + textureLod(reflectionMap, mirrorUv + vec2(0.0, texel.y), level).rgb * 0.16
              + textureLod(reflectionMap, mirrorUv - vec2(0.0, texel.y), level).rgb * 0.16;
            float facing = clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
            float amount = mix(0.05, 0.62, pow(1.0 - facing, 3.2)) * reflectionStrength;
            outgoingLight = mix(outgoingLight, min(mirror, vec3(2.5)), amount);
          }
          #include <opaque_fragment>`,
        );
    };
    floor.needsUpdate = true;
  }

  set enabled(value: boolean) {
    this.#uniforms.reflectionStrength.value = value ? 1 : 0;
  }

  setSize(width: number, height: number): void {
    this.#target.setSize(Math.max(1, width >> 1), Math.max(1, height >> 1));
  }

  /** Renders the scene mirrored at the floor. Floors must be hidden by the caller. */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    const mirror = this.#camera;
    const position = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const forward = new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld);
    mirror.position.set(position.x, -position.y, position.z);
    mirror.up.set(0, 1, 0);
    mirror.lookAt(position.x + forward.x, -position.y - forward.y, position.z + forward.z);
    mirror.near = camera.near;
    mirror.far = camera.far;
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirror.updateMatrixWorld();

    this.#uniforms.reflectionMatrix.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(mirror.projectionMatrix)
      .multiply(mirror.matrixWorldInverse);

    const toneMapping = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setRenderTarget(this.#target);
    renderer.clear();
    renderer.render(scene, mirror);
    renderer.setRenderTarget(null);
    renderer.toneMapping = toneMapping;
  }

  dispose(): void {
    this.#target.dispose();
  }
}
