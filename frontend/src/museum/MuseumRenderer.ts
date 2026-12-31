import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { CameraRig, yawTowards, type Pose } from './camera/cameraRig.ts';
import { pick, type Pick } from './camera/picking.ts';
import { exhibitPose, hallPose, overviewPose } from './camera/viewpoints.ts';
import {
  createArchiveModel,
  createExhibitModels,
  disposeModel,
} from './exhibits/exhibitModels.ts';
import { createDecals, slotMatrix, type ExhibitAssets } from './exhibits/exhibitField.ts';
import { toWorld, unite, yawOf, type Point, type Rect } from './layout/geometry.ts';
import type { Hall } from './layout/plan.ts';
import { DIMENSIONS } from './layout/dimensions.ts';
import { findRoute, locate, smoothRoute } from './layout/route.ts';
import { isWalkable, moveWithin, walkableAreas } from './layout/walkable.ts';
import { createEnvironment } from './lighting/environment.ts';
import { ContactShadePass } from './lighting/contactShadePass.ts';
import { LightRig } from './lighting/lightRig.ts';
import { FloorReflection } from './materials/floorReflection.ts';
import { createMaterialLibrary, type MaterialLibrary } from './materials/materialLibrary.ts';
import { lowerQuality, QUALITY, type QualityLevel } from './quality.ts';
import { HallNode } from './scene/hallNode.ts';
import type { MuseumScene } from './scene/museumScene.ts';
import { OverviewLabels } from './scene/overviewLabels.ts';
import type { MuseumTheme } from './theme.ts';

export interface CameraReport {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly hallId: string;
  /** False while the camera looks at the building from outside. */
  readonly isInside: boolean;
}

export interface MuseumEvents {
  pick(target: Pick): void;
  camera(report: CameraReport): void;
  /** The renderer reduced the quality to keep the frame rate up. */
  quality(level: QualityLevel): void;
  /** Drawing stopped because nothing moves, or started again. */
  settled(isSettled: boolean): void;
  contextLost(): void;
}

export interface WalkInput {
  readonly forward: number;
  readonly strafe: number;
  readonly turn: number;
  readonly fast: boolean;
}

const STILL: WalkInput = { forward: 0, strafe: 0, turn: 0, fast: false };
const EXPOSURE = 1.02;
const SLOW_FRAME_SECONDS = 1 / 34;
/** Fewer pixels are tried before an effect is switched off. */
const RESOLUTION_STEPS = [1, 0.82, 0.68] as const;
/** Part of an exported picture that belongs to its caption. */
const CAPTION_SHARE = 0.18;
/** Pictures are drawn with up to this many pixels and then scaled down. */
const MAX_CAPTURE_PIXELS = 3840 * 2160;

/** What a picture shows. `current` keeps the view of the visitor. */
export type CaptureView = 'current' | 'atrium' | 'building' | { readonly exhibitId: string };

export interface CaptureOptions {
  readonly view?: CaptureView;
  /** Another moment of the same museum; the visitor stays where they are. */
  readonly scene?: MuseumScene;
  /** Frames the picture as if this moment was shown, so that two pictures match. */
  readonly frameLike?: MuseumScene;
  /** Uses the high quality level for this picture only. */
  readonly best?: boolean;
}

/** A dark table under the building that dissolves into the background. */
function createGround(): THREE.RingGeometry {
  const ground = new THREE.RingGeometry(0, 1, 96, 12).rotateX(-Math.PI / 2);
  const position = ground.getAttribute('position');
  const colors: number[] = [];
  for (let i = 0; i < position.count; i += 1) {
    const distance = Math.hypot(position.getX(i), position.getZ(i));
    colors.push(1, 1, 1, Math.max(0, 1 - distance) ** 1.6);
  }
  ground.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  return ground;
}

/**
 * Draws a museum description and moves the camera. It reports what the visitor
 * does but never decides what that means: selection, time and data belong to
 * the application.
 */
export class MuseumRenderer {
  readonly #canvas: HTMLCanvasElement;
  readonly #theme: MuseumTheme;
  readonly #events: MuseumEvents;
  readonly #renderer: THREE.WebGLRenderer;
  readonly #scene = new THREE.Scene();
  readonly #camera = new THREE.PerspectiveCamera(55, 1, 0.08, 220);
  readonly #rig = new CameraRig();
  readonly #lights: LightRig;
  readonly #environment: THREE.WebGLRenderTarget;
  readonly #assets: ExhibitAssets;
  readonly #nodes = new Map<string, HallNode>();
  readonly #ground: THREE.Mesh<THREE.RingGeometry, THREE.MeshStandardMaterial>;
  readonly #marker: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>;
  #materials: MaterialLibrary;
  #reflection: FloorReflection | null = null;
  #composer: EffectComposer | null = null;
  #contactShade: ContactShadePass | null = null;
  #quality: QualityLevel;
  #automaticQuality: boolean;
  #museum: MuseumScene | null = null;
  #areas: Rect[] = [];
  #pending: string[] = [];
  #overview = false;
  #labels: OverviewLabels | null = null;
  /** Rotation of the overview by the visitor. */
  #turn = 0;
  /** Part of the plan in the overview; it follows the growing building. */
  #framing: Rect | null = null;
  /** Halls opened by the commit just shown. */
  #opened = new Set<string>();
  /** True while a picture is drawn, which nobody else has to know about. */
  #isCapturing = false;
  #resolution = 0;
  #reducedMotion = false;
  #walk: WalkInput = STILL;
  #insets = { right: 0, bottom: 0 };
  #size = { width: 1, height: 1 };
  #fade = { value: 1, target: 1, rate: 6, then: null as (() => void) | null };
  #selected: string | null = null;
  #recorder: { onFrame: (canvas: HTMLCanvasElement) => void } | null = null;
  #frame = 0;
  #lastTime = 0;
  #slowFrames = 0;
  #measured = 0;
  #isSettled = false;
  #disposed = false;

  constructor(
    canvas: HTMLCanvasElement,
    theme: MuseumTheme,
    events: MuseumEvents,
    options: { quality: QualityLevel; automaticQuality: boolean },
  ) {
    this.#canvas = canvas;
    this.#theme = theme;
    this.#events = events;
    this.#quality = options.quality;
    this.#automaticQuality = options.automaticQuality;
    this.#renderer = new THREE.WebGLRenderer({
      canvas,
      // Smoothing costs too much without a graphics card.
      antialias: options.quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.#renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.#renderer.toneMappingExposure = EXPOSURE;
    this.#renderer.shadowMap.enabled = true;
    this.#renderer.shadowMap.type = THREE.PCFShadowMap;
    this.#renderer.info.autoReset = false;

    this.#camera.rotation.order = 'YXZ';
    this.#environment = createEnvironment(this.#renderer, theme);
    this.#scene.environment = this.#environment.texture;
    this.#scene.environmentIntensity = 0.72;
    this.#scene.background = new THREE.Color(theme.light.night);
    this.#lights = new LightRig(theme);
    this.#assets = {
      models: createExhibitModels(),
      archive: createArchiveModel(),
      decals: createDecals(),
    };
    this.#materials = createMaterialLibrary(theme, QUALITY[this.#quality].textureDetail);

    this.#ground = new THREE.Mesh(
      createGround(),
      new THREE.MeshStandardMaterial({ color: '#333c3c', roughness: 0.95, vertexColors: true, transparent: true }),
    );
    this.#ground.position.y = -0.06;
    this.#ground.receiveShadow = true;
    this.#ground.visible = false;

    this.#marker = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(2.1, 0.03, 1.5).translate(0, 0.03, 0.78)),
      new THREE.LineBasicMaterial({ color: theme.light.accent, transparent: true, opacity: 0.85 }),
    );
    this.#marker.matrixAutoUpdate = false;
    this.#marker.visible = false;
    this.#scene.add(this.#lights, this.#ground, this.#marker);

    this.#applyQuality();
    canvas.addEventListener('webglcontextlost', this.#onContextLost);
  }

  // --- description -------------------------------------------------------

  setScene(museum: MuseumScene): void {
    const isNewBuilding = this.#museum?.plan !== museum.plan;
    const animated = !isNewBuilding && !this.#reducedMotion && !this.#isCapturing;
    if (isNewBuilding) this.#clearHalls();
    const before = this.#museum?.state;
    this.#opened = new Set(
      animated && before && before.commitIndex < museum.state.commitIndex
        ? [...museum.state.halls.keys()].filter((id) => !before.halls.has(id))
        : [],
    );
    this.#museum = museum;
    this.#areas = walkableAreas(museum.state);
    for (const [id, node] of this.#nodes) {
      const state = museum.state.halls.get(id);
      if (state) {
        node.update(state, museum, animated);
      } else {
        this.#scene.remove(node);
        node.dispose();
        this.#nodes.delete(id);
      }
    }
    if (isNewBuilding) {
      const atrium = museum.plan.halls.get(museum.plan.atriumId);
      if (atrium) this.#rig.jumpTo(this.#hallPose(atrium));
      // The first room is ready immediately, the others follow frame by frame.
      this.#buildHall(museum.plan.atriumId);
    } else if (!this.#overview && !isWalkable(this.#areas, this.#rig.pose)) {
      // The hall around the visitor does not exist at this commit.
      this.#rig.stop();
      this.#rig.moveTo(moveWithin(this.#areas, this.#rig.pose, { x: 0, z: 0 }));
    }
    this.#placeMarker();
    if (this.#overview) {
      this.#frameOverview();
      this.#labelOverview();
    }
    this.#lights.requestShadowUpdate();
    this.#planHalls();
    this.#report();
    this.invalidate();
  }

  setSelected(exhibitId: string | null): void {
    this.#selected = exhibitId;
    this.#placeMarker();
    this.invalidate();
  }

  setReducedMotion(reduced: boolean): void {
    this.#reducedMotion = reduced;
  }

  /** Space covered by panels; the picture is centred in what remains. */
  setInsets(right: number, bottom: number): void {
    if (this.#insets.right === right && this.#insets.bottom === bottom) return;
    this.#insets = { right, bottom };
    this.#updateProjection();
    if (this.#overview) this.#rig.jumpTo(this.#overviewPose(this.#turn));
    this.invalidate();
  }

  setQuality(level: QualityLevel, automatic: boolean): void {
    this.#automaticQuality = automatic;
    if (level === this.#quality && this.#resolution === 0) return;
    this.#resolution = 0;
    const detailChanged = QUALITY[level].textureDetail !== QUALITY[this.#quality].textureDetail;
    this.#quality = level;
    if (detailChanged) {
      this.#clearHalls();
      this.#materials.dispose();
      this.#materials = createMaterialLibrary(this.#theme, QUALITY[level].textureDetail);
      this.#reflection?.dispose();
      this.#reflection = null;
    }
    this.#applyQuality();
    this.#planHalls();
    this.invalidate();
  }

  // --- movement ----------------------------------------------------------

  goToHall(id: string): void {
    const museum = this.#museum;
    const state = museum?.state.halls.get(id);
    if (!museum || !state) return;
    this.#leaveOverview(() => {
      const target = this.#hallPose(state.hall);
      const points = findRoute(museum.plan, this.#rig.pose, id);
      const end = points.at(-1) as Point;
      const fromBehind =
        points.length > 1 &&
        Math.hypot(end.x - target.x, end.z - target.z) > state.hall.depth / 2 &&
        locate(museum.plan, this.#rig.pose)?.hallId !== undefined;
      if (points.length === 1) points.push(target);
      this.#travel(
        points,
        fromBehind ? yawOf(state.hall.frame.heading) + Math.PI : target.yaw,
        fromBehind ? 0 : target.pitch,
      );
    });
  }

  goToCorridor(id: string): void {
    const state = this.#museum?.state.halls.get(id);
    if (!state || state.corridorEnd === null) return;
    const { hall } = state;
    const depth = hall.depth + DIMENSIONS.wallThickness + 1.2;
    this.#leaveOverview(() => {
      this.#travel(
        [this.#rig.pose, toWorld(hall.frame, 0, hall.depth - 1.6), toWorld(hall.frame, 0, depth)],
        yawOf(hall.frame.heading),
      );
    });
  }

  focusExhibit(id: string): void {
    const museum = this.#museum;
    const exhibit = museum?.state.exhibits.get(id);
    const state = exhibit && museum?.state.halls.get(exhibit.hallId);
    if (!museum || !exhibit || !state) return;
    this.#leaveOverview(() => {
      const target = exhibitPose(state.hall, exhibit, this.#camera.aspect < 0.9 ? 4.6 : 4.1);
      this.#travel(
        [...findRoute(museum.plan, this.#rig.pose, exhibit.hallId), target],
        target.yaw,
        target.pitch,
      );
    });
  }

  walkTo(point: Point): void {
    const { pose } = this.#rig;
    const distance = Math.hypot(point.x - pose.x, point.z - pose.z);
    const goal = moveWithin(this.#areas, pose, { x: point.x - pose.x, z: point.z - pose.z });
    if (distance < 0.3 || Math.hypot(goal.x - pose.x, goal.z - pose.z) < 0.3) return;
    this.#travel([pose, goal], yawTowards(pose, goal));
  }

  resetCamera(): void {
    const museum = this.#museum;
    if (!museum) return;
    const atrium = museum.plan.halls.get(museum.plan.atriumId);
    if (!atrium) return;
    this.#cut(() => {
      this.#setOverview(false);
      this.#rig.jumpTo(this.#hallPose(atrium));
    });
  }

  showOverview(): void {
    if (this.#overview) return;
    this.#cut(() => {
      this.#turn = 0;
      this.#setOverview(true);
      this.#rig.jumpTo(this.#overviewPose(0));
    });
  }

  setWalkInput(input: WalkInput): void {
    this.#walk = input;
    if (input.forward !== 0 || input.strafe !== 0 || input.turn !== 0) {
      this.#rig.stop();
      this.invalidate();
    }
  }

  look(yaw: number, pitch: number): void {
    if (this.#overview) {
      this.#turn += yaw * 1.4;
      this.#rig.jumpTo(this.#overviewPose(this.#turn));
      this.invalidate();
      return;
    }
    this.#rig.stop();
    this.#rig.look(yaw, pitch);
    this.#report();
    this.invalidate();
  }

  step(distance: number): void {
    if (this.#overview) return;
    this.#rig.stop();
    this.#moveBy(distance, 0);
    this.invalidate();
  }

  pickAt(clientX: number, clientY: number): Pick | null {
    const museum = this.#museum;
    if (!museum) return null;
    const bounds = this.#canvas.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((clientX - bounds.left) / bounds.width) * 2 - 1,
      1 - ((clientY - bounds.top) / bounds.height) * 2,
    );
    const raycaster = new THREE.Raycaster();
    this.#syncCamera();
    raycaster.setFromCamera(pointer, this.#camera);
    if (this.#overview) {
      const hit = raycaster.ray.intersectPlane(
        new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
        new THREE.Vector3(),
      );
      const place = hit && locate(museum.plan, hit);
      return place && museum.state.halls.has(place.hallId)
        ? { kind: 'hall', hallId: place.hallId }
        : null;
    }
    return pick(raycaster.ray, museum.plan, museum.state);
  }

  // --- scripted shots and capture ------------------------------------------

  /** Places the camera directly. `light` fades the picture for cuts. */
  setShot(pose: Pose | { readonly overviewTurn: number }, light: number): void {
    const isOverview = 'overviewTurn' in pose;
    this.#setOverview(isOverview);
    if (isOverview) this.#turn = pose.overviewTurn;
    this.#rig.jumpTo(isOverview ? this.#overviewPose(pose.overviewTurn) : pose);
    this.#fade = { value: light, target: light, rate: 6, then: null };
    this.#planHalls();
    this.#report();
    this.invalidate();
  }

  endShots(): void {
    this.#fade = { value: 1, target: 1, rate: 6, then: null };
    this.resetCamera();
  }

  /** Draws the current view at any size without touching the page layout. */
  captureStill(width: number, height: number, options: CaptureOptions = {}): HTMLCanvasElement {
    const { width: oldWidth, height: oldHeight } = this.#size;
    const { view = 'current', scene, frameLike, best = false } = options;
    const insets = this.#insets;
    const museum = this.#museum;
    const quality = this.#quality;
    const kept = { pose: this.#rig.pose, overview: this.#overview, fade: this.#fade, turn: this.#turn, framing: this.#framing };
    const isMoved = view !== 'current' || scene !== undefined;
    this.#isCapturing = true;
    this.#insets = { right: 0, bottom: 0 };
    if (best && quality !== 'high') this.setQuality('high', this.#automaticQuality);
    // Sizes come first: the best view depends on the shape of the picture.
    const detail =
      this.#quality === 'low' ? 1 : Math.min(2, Math.max(1, Math.sqrt(MAX_CAPTURE_PIXELS / (width * height))));
    this.#resizeBuffers(width, height, detail);
    if (scene) this.setScene(scene);
    if (isMoved) this.#fade = { value: 1, target: 1, rate: 6, then: null };
    if (view !== 'current') this.#showView(view, frameLike);
    else if (scene) this.#rig.jumpTo(kept.pose);
    this.#planHalls();
    this.#buildAllPending();
    for (const node of this.#nodes.values()) node.finish();
    this.#marker.visible = false;
    this.#lights.requestShadowUpdate();
    this.#draw();
    const copy = document.createElement('canvas');
    copy.width = width;
    copy.height = height;
    const context = copy.getContext('2d');
    if (context) {
      context.imageSmoothingQuality = 'high';
      context.drawImage(this.#canvas, 0, 0, width, height);
    }
    if (scene && museum) this.setScene(museum);
    if (this.#quality !== quality) this.setQuality(quality, this.#automaticQuality);
    if (isMoved) {
      this.#fade = kept.fade;
      this.#turn = kept.turn;
      this.#setOverview(kept.overview);
      this.#framing = kept.framing;
      this.#rig.jumpTo(kept.pose);
      this.#planHalls();
      this.#buildAllPending();
      this.#lights.requestShadowUpdate();
    }
    this.#insets = insets;
    this.#isCapturing = false;
    this.#resizeBuffers(oldWidth, oldHeight, this.#pixelRatio());
    this.#placeMarker();
    this.#draw();
    return copy;
  }

  #showView(view: Exclude<CaptureView, 'current'>, frameLike?: MuseumScene): void {
    const museum = frameLike ?? this.#museum;
    if (!museum) return;
    if (view === 'building') {
      this.#turn = 0;
      this.#setOverview(true);
      this.#framing = this.#openBounds(museum);
      this.#rig.jumpTo(this.#overviewPose(0));
      return;
    }
    this.#setOverview(false);
    const exhibit = view === 'atrium' ? undefined : museum.state.exhibits.get(view.exhibitId);
    const hall = museum.plan.halls.get(exhibit?.hallId ?? museum.plan.atriumId);
    if (!hall) return;
    this.#rig.jumpTo(
      exhibit ? exhibitPose(hall, exhibit, this.#camera.aspect < 0.9 ? 4.2 : 3.6, 0.42) : this.#hallPose(hall),
    );
  }

  /**
   * Draws at a fixed size for a recording and hands over every frame. Pass null
   * to return to the page layout.
   */
  setRecorder(
    recorder: { width: number; height: number; onFrame: (canvas: HTMLCanvasElement) => void } | null,
  ): void {
    this.#recorder = recorder;
    if (recorder) this.#resizeBuffers(recorder.width, recorder.height, 1);
    else this.#resizeBuffers(this.#size.width, this.#size.height, this.#pixelRatio());
    this.invalidate();
  }

  // --- lifecycle -----------------------------------------------------------

  resize(width: number, height: number): void {
    if (width < 1 || height < 1) return;
    this.#size = { width, height };
    if (this.#recorder) return;
    this.#resizeBuffers(width, height, this.#pixelRatio());
    this.invalidate();
  }

  invalidate(): void {
    if (this.#frame !== 0 || this.#disposed) return;
    if (this.#isSettled) this.#setSettled(false);
    this.#lastTime = performance.now();
    this.#frame = requestAnimationFrame(this.#tick);
  }

  /** Numbers for performance checks. */
  get statistics(): { drawCalls: number; triangles: number; halls: number; quality: QualityLevel } {
    const { render } = this.#renderer.info;
    return {
      drawCalls: render.calls,
      triangles: render.triangles,
      halls: this.#nodes.size,
      quality: this.#quality,
    };
  }

  dispose(): void {
    this.#disposed = true;
    cancelAnimationFrame(this.#frame);
    this.#canvas.removeEventListener('webglcontextlost', this.#onContextLost);
    this.#clearHalls();
    this.#materials.dispose();
    this.#reflection?.dispose();
    this.#disposeComposer();
    for (const model of Object.values(this.#assets.models)) disposeModel(model);
    disposeModel(this.#assets.archive);
    for (const geometry of Object.values(this.#assets.decals)) geometry.dispose();
    this.#ground.geometry.dispose();
    this.#ground.material.dispose();
    this.#marker.geometry.dispose();
    this.#marker.material.dispose();
    this.#labels?.dispose();
    this.#lights.dispose();
    this.#environment.dispose();
    this.#renderer.dispose();
  }

  // --- internals -------------------------------------------------------------

  readonly #onContextLost = (event: Event): void => {
    event.preventDefault();
    if (!this.#disposed) this.#events.contextLost();
  };

  readonly #tick = (time: number): void => {
    this.#frame = 0;
    const elapsed = Math.max(0, (time - this.#lastTime) / 1000);
    this.#lastTime = time;
    // Slow devices skip frames instead of moving slowly, up to a limit.
    const seconds = Math.min(0.12, elapsed);

    const travelling = this.#rig.advance(seconds);
    const framing = this.#advanceFraming(seconds);
    const walking = this.#advanceWalk(seconds);
    const fading = this.#advanceFade(seconds);
    let growing = false;
    for (const node of this.#nodes.values()) {
      if (!node.isAnimating) continue;
      node.advance(seconds);
      growing = true;
    }
    if (growing) this.#lights.requestShadowUpdate();
    if (travelling || walking) {
      this.#planHalls();
      this.#report();
    }
    this.#buildSomePending();

    // Names without their halls would confuse, so they wait for the building.
    if (this.#labels) this.#labels.visible = this.#pending.length < 3;
    this.#draw();
    this.#watchFrameTime(elapsed);
    if (travelling || walking || fading || growing || framing || this.#pending.length > 0) {
      this.#frame = requestAnimationFrame(this.#tick);
    } else if (this.#frame === 0) {
      this.#setSettled(true);
    }
  };

  #setSettled(isSettled: boolean): void {
    this.#isSettled = isSettled;
    this.#events.settled(isSettled);
  }

  #advanceWalk(seconds: number): boolean {
    const { forward, strafe, turn, fast } = this.#walk;
    if ((forward === 0 && strafe === 0 && turn === 0) || this.#overview) return false;
    this.#rig.look(-turn * seconds * 1.7, 0);
    const length = Math.max(1, Math.hypot(forward, strafe));
    const speed = ((fast ? 7.5 : 3.6) * seconds) / length;
    this.#moveBy(forward * speed, strafe * speed);
    return true;
  }

  #moveBy(forward: number, strafe: number): void {
    const { yaw } = this.#rig.pose;
    const delta = {
      x: -Math.sin(yaw) * forward + Math.cos(yaw) * strafe,
      z: -Math.cos(yaw) * forward - Math.sin(yaw) * strafe,
    };
    this.#rig.moveTo(moveWithin(this.#areas, this.#rig.pose, delta));
    this.#planHalls();
    this.#report();
  }

  #advanceFade(seconds: number): boolean {
    const fade = this.#fade;
    if (fade.value === fade.target && !fade.then) return false;
    const step = seconds * fade.rate;
    const difference = fade.target - fade.value;
    fade.value = Math.abs(difference) <= step ? fade.target : fade.value + Math.sign(difference) * step;
    if (fade.value === fade.target && fade.then) {
      const { then } = fade;
      this.#fade = { value: 0, target: 1, rate: fade.rate, then: null };
      then();
      this.#planHalls();
      this.#report();
    }
    return true;
  }

  /** Moves the overview smoothly while time makes the building larger or smaller. */
  #advanceFraming(seconds: number): boolean {
    if (!this.#overview || !this.#framing) return false;
    const goal = this.#openBounds();
    const from = this.#framing;
    const keys = ['x0', 'z0', 'x1', 'z1'] as const;
    if (keys.every((key) => from[key] === goal[key])) return false;
    const share = this.#reducedMotion ? 1 : 1 - Math.exp(-seconds * 2.6);
    const near = (key: (typeof keys)[number]): number => {
      const next = from[key] + (goal[key] - from[key]) * share;
      return Math.abs(goal[key] - next) < 0.01 ? goal[key] : next;
    };
    this.#framing = { x0: near('x0'), z0: near('z0'), x1: near('x1'), z1: near('z1') };
    this.#rig.jumpTo(this.#overviewPose(this.#turn));
    return true;
  }

  /** Dips to black, changes the view, and returns. */
  #cut(change: () => void): void {
    this.#fade = { value: this.#fade.value, target: 0, rate: 5, then: change };
    this.invalidate();
  }

  #leaveOverview(then: () => void): void {
    if (!this.#overview) {
      then();
      return;
    }
    const atrium = this.#museum?.plan.halls.get('');
    this.#cut(() => {
      this.#setOverview(false);
      if (atrium) this.#rig.jumpTo(this.#hallPose(atrium));
      then();
    });
  }

  #travel(points: readonly Point[], yaw: number, pitch = 0): void {
    if (this.#reducedMotion) {
      const end = points.at(-1) as Point;
      this.#cut(() => {
        this.#rig.jumpTo({ x: end.x, z: end.z, y: 1.68, yaw, pitch });
      });
      return;
    }
    this.#rig.travel(smoothRoute(points), yaw, pitch);
    this.invalidate();
  }

  #hallPose(hall: Hall): Pose {
    return hallPose(hall, this.#camera.aspect < 0.9);
  }

  #overviewPose(turn: number): Pose {
    const { width, height } = this.#size;
    const { right, bottom } = this.#insets;
    const caption = this.#recorder || this.#isCapturing ? CAPTION_SHARE : 0;
    return overviewPose(this.#framing ?? this.#openBounds(), this.#camera.fov, this.#camera.aspect, turn, {
      width: 1 - Math.min(0.7, Math.abs(right) / width),
      height: 1 - Math.max(caption, Math.min(0.7, Math.abs(bottom) / height)),
    });
  }

  #openBounds(museum = this.#museum): Rect {
    const rects: Rect[] = [];
    for (const { hall, corridorEnd } of museum?.state.halls.values() ?? []) {
      rects.push(hall.rect);
      if (corridorEnd !== null && hall.corridorRect) rects.push(hall.corridorRect);
    }
    return rects.length > 0 ? unite(rects) : { x0: -10, z0: -10, x1: 10, z1: 10 };
  }

  #setOverview(active: boolean): void {
    if (this.#overview === active) return;
    this.#overview = active;
    this.#framing = active ? this.#openBounds() : null;
    for (const node of this.#nodes.values()) node.setCeilingsVisible(!active);
    this.#ground.visible = active;
    this.#camera.near = 0.08;
    this.#camera.far = 220;
    if (active) this.#frameOverview();
    this.#updateProjection();
    this.#labelOverview();
    this.#placeMarker();
    this.#planHalls();
  }

  /** Fits the ground, the light and the depth range to the open halls. */
  #frameOverview(): void {
    const bounds = this.#openBounds();
    const radius = Math.hypot(bounds.x1 - bounds.x0, bounds.z1 - bounds.z0);
    this.#ground.scale.setScalar(radius * 2.4);
    this.#ground.position.x = (bounds.x0 + bounds.x1) / 2;
    this.#ground.position.z = (bounds.z0 + bounds.z1) / 2;
    this.#camera.near = 1;
    this.#camera.far = radius * 8 + 100;
    this.#lights.coverBuilding(bounds);
  }

  #labelOverview(): void {
    if (this.#labels) {
      this.#scene.remove(this.#labels);
      this.#labels.dispose();
      this.#labels = null;
    }
    if (!this.#overview || !this.#museum) return;
    const { x0, x1, z0, z1 } = this.#openBounds();
    this.#labels = new OverviewLabels(this.#museum, this.#theme, Math.max(24, Math.hypot(x1 - x0, z1 - z0)));
    this.#scene.add(this.#labels);
  }

  /** Chooses the halls to build and drops the ones that are far away. */
  #planHalls(): void {
    const museum = this.#museum;
    if (!museum) return;
    const { x, z } = this.#rig.pose;
    const reach = this.#overview ? Number.POSITIVE_INFINITY : QUALITY[this.#quality].drawDistance;
    const wanted: { id: string; distance: number }[] = [];
    for (const { hall, corridorEnd } of museum.state.halls.values()) {
      const rects = corridorEnd !== null && hall.corridorRect ? [hall.rect, hall.corridorRect] : [hall.rect];
      const distance = Math.min(
        ...rects.map((rect) =>
          Math.hypot(Math.max(rect.x0 - x, 0, x - rect.x1), Math.max(rect.z0 - z, 0, z - rect.z1)),
        ),
      );
      if (distance <= reach) wanted.push({ id: hall.id, distance });
      // A margin avoids building the same hall over and over at the border.
      else if (distance > reach * 1.4) this.#removeHall(hall.id);
    }
    this.#pending = wanted
      .filter(({ id }) => !this.#nodes.has(id))
      .sort((a, b) => a.distance - b.distance)
      .map(({ id }) => id);
    if (!this.#overview) this.#lights.follow(x, z);
    if (this.#pending.length > 0) this.invalidate();
  }

  #buildHall(id: string): void {
    const museum = this.#museum;
    const state = museum?.state.halls.get(id);
    if (!museum || !state || this.#nodes.has(id)) return;
    const node = new HallNode(state, {
      theme: this.#theme,
      materials: this.#materials,
      assets: this.#assets,
    });
    node.setCeilingsVisible(!this.#overview);
    node.update(state, museum, false);
    node.setCeilingsVisible(!this.#overview);
    if (this.#overview && this.#opened.delete(id)) node.rise();
    this.#nodes.set(id, node);
    this.#scene.add(node);
    this.#lights.requestShadowUpdate();
  }

  /** One hall per frame inside; from above as many as fit into a short pause. */
  #buildSomePending(): void {
    const start = performance.now();
    do {
      const next = this.#pending.shift();
      if (next === undefined) return;
      this.#buildHall(next);
    } while (this.#overview && performance.now() - start < 12);
  }

  #buildAllPending(): void {
    for (const id of this.#pending) this.#buildHall(id);
    this.#pending = [];
  }

  #removeHall(id: string): void {
    const node = this.#nodes.get(id);
    if (!node) return;
    this.#scene.remove(node);
    node.dispose();
    this.#nodes.delete(id);
  }

  #clearHalls(): void {
    for (const id of [...this.#nodes.keys()]) this.#removeHall(id);
    this.#pending = [];
  }

  #placeMarker(): void {
    const exhibit = this.#selected ? this.#museum?.state.exhibits.get(this.#selected) : undefined;
    const hall = exhibit && this.#museum?.plan.halls.get(exhibit.hallId);
    this.#marker.visible = Boolean(hall) && !this.#overview;
    if (!exhibit || !hall) return;
    this.#marker.matrix
      .makeRotationY(yawOf(hall.frame.heading))
      .setPosition(hall.frame.origin.x, 0, hall.frame.origin.z)
      .multiply(slotMatrix(hall, exhibit.slot));
    this.#marker.matrixWorldNeedsUpdate = true;
  }

  #report(): void {
    const museum = this.#museum;
    if (!museum || this.#isCapturing) return;
    const { x, z, yaw } = this.#rig.pose;
    const place = this.#overview ? null : locate(museum.plan, { x, z });
    this.#events.camera({ x, z, yaw, hallId: place?.hallId ?? museum.plan.atriumId, isInside: !this.#overview });
  }

  #applyQuality(): void {
    const settings = QUALITY[this.#quality];
    this.#lights.configure(settings.shadowMapSize);
    if (settings.reflections) {
      this.#reflection ??= new FloorReflection(this.#materials.floor);
      this.#reflection.enabled = true;
    } else if (this.#reflection) {
      this.#reflection.enabled = false;
    }
    this.#disposeComposer();
    if (settings.postProcessing) {
      const target = new THREE.WebGLRenderTarget(1, 1, {
        type: THREE.HalfFloatType,
        samples: 4,
        ...(settings.contactShade ? { depthTexture: new THREE.DepthTexture(1, 1) } : {}),
      });
      this.#composer = new EffectComposer(this.#renderer, target);
      this.#composer.addPass(new RenderPass(this.#scene, this.#camera));
      if (settings.contactShade) {
        this.#contactShade = new ContactShadePass(this.#camera);
        this.#composer.addPass(this.#contactShade);
      }
      this.#composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.1, 0.6, 1.25));
      this.#composer.addPass(new OutputPass());
    }
    this.#resizeBuffers(this.#size.width, this.#size.height, this.#pixelRatio());
  }

  #disposeComposer(): void {
    for (const pass of this.#composer?.passes ?? []) pass.dispose();
    this.#composer?.dispose();
    this.#composer = null;
    this.#contactShade = null;
  }

  #pixelRatio(): number {
    return (
      Math.min(window.devicePixelRatio, QUALITY[this.#quality].pixelRatio) *
      (RESOLUTION_STEPS[this.#resolution] ?? 1)
    );
  }

  #resizeBuffers(width: number, height: number, pixelRatio: number): void {
    this.#renderer.setPixelRatio(pixelRatio);
    this.#renderer.setSize(width, height, false);
    this.#composer?.setPixelRatio(pixelRatio);
    this.#composer?.setSize(width, height);
    this.#reflection?.setSize(width * pixelRatio, height * pixelRatio);
    this.#camera.aspect = width / height;
    // Narrow screens need a taller angle to keep both walls in view.
    this.#camera.fov = this.#camera.aspect < 1 ? 72 : this.#camera.aspect < 1.4 ? 66 : 60;
    this.#updateProjection();
  }

  #updateProjection(): void {
    const width = this.#size.width;
    const height = this.#size.height;
    const { right, bottom } = this.#insets;
    if (this.#recorder || this.#isCapturing) {
      // Pictures and videos have a caption, so the building stands above it.
      if (this.#overview) this.#camera.setViewOffset(this.#camera.aspect, 1, 0, CAPTION_SHARE / 2, this.#camera.aspect, 1);
      else this.#camera.clearViewOffset();
    } else if (right !== 0 || bottom !== 0) {
      this.#camera.setViewOffset(width, height, right / 2, bottom / 2, width, height);
    } else {
      this.#camera.clearViewOffset();
    }
    this.#camera.updateProjectionMatrix();
  }

  #syncCamera(): void {
    const { x, y, z, yaw, pitch } = this.#rig.pose;
    this.#camera.position.set(x, y, z);
    this.#camera.rotation.set(pitch, yaw, 0);
    this.#camera.updateMatrixWorld();
  }

  #draw(): void {
    this.#syncCamera();
    this.#renderer.info.reset();
    this.#renderer.toneMappingExposure = EXPOSURE * this.#fade.value ** 2;
    if (this.#reflection && QUALITY[this.#quality].reflections && !this.#overview) {
      for (const node of this.#nodes.values()) node.setFloorsVisible(false);
      this.#reflection.render(this.#renderer, this.#scene, this.#camera);
      for (const node of this.#nodes.values()) node.setFloorsVisible(true);
    }
    if (this.#contactShade) this.#contactShade.reach = this.#overview ? 2.4 : 0.6;
    if (this.#composer) this.#composer.render();
    else this.#renderer.render(this.#scene, this.#camera);
    this.#recorder?.onFrame(this.#canvas);
  }

  #watchFrameTime(elapsed: number): void {
    // Ignores pauses, such as a hidden tab, and the frames that build halls.
    if (this.#recorder) return;
    if (!this.#automaticQuality || elapsed <= 0 || elapsed > 0.5 || this.#pending.length > 0) return;
    this.#measured += 1;
    if (elapsed > SLOW_FRAME_SECONDS) this.#slowFrames += 1;
    if (this.#measured < 45) return;
    const slow = this.#slowFrames / this.#measured > 0.6;
    this.#measured = 0;
    this.#slowFrames = 0;
    if (!slow) return;
    if (this.#quality !== 'low' && this.#resolution < RESOLUTION_STEPS.length - 1) {
      this.#resolution += 1;
      this.#resizeBuffers(this.#size.width, this.#size.height, this.#pixelRatio());
      return;
    }
    const next = lowerQuality(this.#quality);
    if (next) {
      this.setQuality(next, true);
      this.#events.quality(next);
    }
  }
}
