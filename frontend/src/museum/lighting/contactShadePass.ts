import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js';

const VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const READ_DEPTH = `
uniform sampler2D depthMap;
uniform mat4 unproject;
varying vec2 vUv;
vec3 placeAt(vec2 uv) {
  vec4 place = unproject * vec4(vec3(uv, textureLod(depthMap, uv, 0.0).x) * 2.0 - 1.0, 1.0);
  return place.xyz / place.w;
}`;

/** Scalable ambient obscurance, after McGuire and others (2012). */
const SHADE = `
${READ_DEPTH}
uniform vec2 texel;
uniform float radius;
uniform float scale;
void main() {
  if (texture2D(depthMap, vUv).x >= 1.0) { gl_FragColor = vec4(1.0, 0.0, 0.0, 1.0); return; }
  vec3 here = placeAt(vUv);
  vec3 right = placeAt(vUv + vec2(texel.x, 0.0)) - here;
  vec3 left = here - placeAt(vUv - vec2(texel.x, 0.0));
  vec3 up = placeAt(vUv + vec2(0.0, texel.y)) - here;
  vec3 down = here - placeAt(vUv - vec2(0.0, texel.y));
  vec3 normal = normalize(cross(
    abs(right.z) < abs(left.z) ? right : left,
    abs(up.z) < abs(down.z) ? up : down));
  float reach = min(radius * scale / -here.z, 0.22);
  float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  float sum = 0.0;
  for (int i = 0; i < 14; i += 1) {
    float part = (float(i) + 0.5) / 14.0;
    float angle = part * 6.2831853 * 5.0 + turn;
    vec2 offset = vec2(cos(angle), sin(angle)) * part * reach;
    offset.x *= texel.x / texel.y;
    vec3 way = placeAt(vUv + offset) - here;
    float squared = dot(way, way);
    float fall = max(radius * radius - squared, 0.0);
    sum += fall * fall * fall * max((dot(way, normal) - 0.012 * radius - 0.0012 * -here.z) / (0.01 + squared), 0.0);
  }
  float open = max(0.0, 1.0 - sum * 5.0 / (pow(radius, 6.0) * 14.0) * radius);
  gl_FragColor = vec4(open, 0.0, 0.0, 1.0);
}`;

const BLUR = `
${READ_DEPTH}
uniform sampler2D shadeMap;
uniform vec2 direction;
void main() {
  float here = placeAt(vUv).z;
  float sum = texture2D(shadeMap, vUv).x;
  float total = 1.0;
  for (int i = -3; i <= 3; i += 1) {
    if (i == 0) continue;
    vec2 uv = vUv + direction * float(i);
    float weight = max(0.0, 1.0 - abs(placeAt(uv).z - here) / (0.02 - here * 0.02)) * (1.0 - abs(float(i)) * 0.18);
    sum += textureLod(shadeMap, uv, 0.0).x * weight;
    total += weight;
  }
  gl_FragColor = vec4(sum / total, 0.0, 0.0, 1.0);
}`;

const APPLY = `
uniform sampler2D tDiffuse;
uniform sampler2D shadeMap;
uniform float strength;
varying vec2 vUv;
void main() {
  vec4 color = texture2D(tDiffuse, vUv);
  // Light sources and sunlit stone keep their brightness.
  float lit = smoothstep(0.75, 1.5, dot(color.rgb, vec3(0.2126, 0.7152, 0.0722)));
  float shade = mix(1.0, texture2D(shadeMap, vUv).x, strength * (1.0 - lit * 0.7));
  // Shaded stone keeps some warm light from its surroundings.
  gl_FragColor = vec4(color.rgb * mix(vec3(shade), vec3(1.0), (1.0 - shade) * vec3(0.12, 0.07, 0.03)), color.a);
}`;

const material = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false });

/**
 * Darkens corners and the space where objects touch. It works from the depth of
 * the finished picture at half resolution, so the scene is not drawn again.
 */
export class ContactShadePass extends Pass {
  readonly #camera: THREE.PerspectiveCamera;
  readonly #targets: readonly [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  readonly #shade: THREE.ShaderMaterial;
  readonly #blur: THREE.ShaderMaterial;
  readonly #apply: THREE.ShaderMaterial;
  readonly #quad = new FullScreenQuad();

  constructor(camera: THREE.PerspectiveCamera) {
    super();
    this.#camera = camera;
    const target = (): THREE.WebGLRenderTarget =>
      new THREE.WebGLRenderTarget(1, 1, { format: THREE.RedFormat, depthBuffer: false });
    this.#targets = [target(), target()];
    const depth = () => ({ depthMap: { value: null }, unproject: { value: new THREE.Matrix4() } });
    this.#shade = material(SHADE, {
      ...depth(),
      texel: { value: new THREE.Vector2() },
      radius: { value: 0.6 },
      scale: { value: 1 },
    });
    this.#blur = material(BLUR, {
      ...depth(),
      shadeMap: { value: null },
      direction: { value: new THREE.Vector2() },
    });
    this.#apply = material(APPLY, {
      tDiffuse: { value: null },
      shadeMap: { value: this.#targets[0].texture },
      strength: { value: 0.85 },
    });
  }

  /** Size of the surroundings that can shade a point, in metres. */
  set reach(metres: number) {
    (this.#shade.uniforms['radius'] as THREE.IUniform<number>).value = metres;
  }

  override setSize(width: number, height: number): void {
    for (const target of this.#targets) target.setSize(Math.max(1, width >> 1), Math.max(1, height >> 1));
  }

  override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
  ): void {
    const [first, second] = this.#targets;
    const draw = (pass: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null): void => {
      this.#quad.material = pass;
      renderer.setRenderTarget(target);
      this.#quad.render(renderer);
    };
    const set = (pass: THREE.ShaderMaterial, name: string, value: unknown): void => {
      (pass.uniforms[name] as THREE.IUniform).value = value;
    };
    const { width, height } = first;
    for (const pass of [this.#shade, this.#blur]) {
      set(pass, 'depthMap', readBuffer.depthTexture);
      set(pass, 'unproject', this.#camera.projectionMatrixInverse);
    }
    (this.#shade.uniforms['texel']?.value as THREE.Vector2).set(1 / width, 1 / height);
    set(this.#shade, 'scale', 0.5 / Math.tan((this.#camera.fov * Math.PI) / 360));
    draw(this.#shade, first);

    const direction = this.#blur.uniforms['direction']?.value as THREE.Vector2;
    set(this.#blur, 'shadeMap', first.texture);
    direction.set(1.4 / width, 0);
    draw(this.#blur, second);
    set(this.#blur, 'shadeMap', second.texture);
    direction.set(0, 1.4 / height);
    draw(this.#blur, first);

    set(this.#apply, 'tDiffuse', readBuffer.texture);
    draw(this.#apply, this.renderToScreen ? null : writeBuffer);
  }

  override dispose(): void {
    for (const target of this.#targets) target.dispose();
    for (const pass of [this.#shade, this.#blur, this.#apply]) pass.dispose();
    this.#quad.dispose();
  }
}
