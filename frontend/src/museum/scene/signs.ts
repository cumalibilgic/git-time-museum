import * as THREE from 'three';
import { canvasTexture, createCanvas } from '../materials/paintedTextures.ts';
import type { MuseumTheme } from '../theme.ts';

const PIXELS_PER_METRE = 200;

export function fitText(context: CanvasRenderingContext2D, text: string, width: number): string {
  if (context.measureText(text).width <= width) return text;
  // Cut in the middle: both the beginning and the extension stay readable.
  let keep = text.length - 1;
  while (keep > 4) {
    const head = Math.ceil(keep * 0.6);
    const candidate = `${text.slice(0, head)}…${text.slice(text.length - (keep - head))}`;
    if (context.measureText(candidate).width <= width) return candidate;
    keep -= 1;
  }
  return `${text.slice(0, 3)}…`;
}

export interface SignOptions {
  readonly title: string;
  readonly detail?: string;
  readonly width: number;
  readonly height: number;
  readonly color: string;
  /** Omit for lettering applied directly to a wall. */
  readonly background?: string;
  readonly align?: 'left' | 'center';
  readonly weight?: number;
}

/** A text surface with its own texture. Call `dispose` on removal. */
export class Sign extends THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial> {
  constructor(theme: MuseumTheme, options: SignOptions) {
    const { width, height, title, detail, color, background, align = 'center' } = options;
    const { canvas, context } = createCanvas(
      Math.min(2048, Math.round(width * PIXELS_PER_METRE)),
      Math.round((height * Math.min(2048, width * PIXELS_PER_METRE)) / width),
    );
    if (background) {
      context.fillStyle = background;
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    const padding = canvas.height * 0.14;
    const x = align === 'left' ? padding : canvas.width / 2;
    const size = canvas.height * (detail ? 0.5 : 0.56);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'middle';
    context.font = `${options.weight ?? 300} ${size}px ${theme.displayFont}`;
    context.fillText(
      fitText(context, title, canvas.width - padding * 2),
      x,
      canvas.height * (detail ? 0.38 : 0.54),
    );
    if (detail) {
      context.globalAlpha = 0.75;
      context.font = `400 ${canvas.height * 0.17}px ${theme.displayFont}`;
      context.fillText(
        fitText(context, detail, canvas.width - padding * 2),
        x,
        canvas.height * 0.8,
      );
    }
    super(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshStandardMaterial({
        map: canvasTexture(canvas),
        transparent: !background,
        roughness: 0.7,
        // Lettering stays legible where the room is dark.
        emissive: '#ffffff',
        emissiveIntensity: 0.28,
        depthWrite: Boolean(background),
      }),
    );
    this.material.emissiveMap = this.material.map;
  }

  override dispose(): void {
    this.geometry.dispose();
    this.material.map?.dispose();
    this.material.dispose();
  }
}

export function disposeSigns(object: THREE.Object3D): void {
  object.traverse((child) => {
    if (child instanceof Sign) child.dispose();
  });
}
