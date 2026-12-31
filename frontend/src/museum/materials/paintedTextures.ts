import * as THREE from 'three';
import type { MuseumTheme } from '../theme.ts';
import { createRandom, tileableNoise } from './noise.ts';

export function createCanvas(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is not available');
  return { canvas, context };
}

export function canvasTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Four abstract code listings side by side. They are ornaments, not file contents. */
export function paintCodeScreens(theme: MuseumTheme): THREE.Texture {
  const { canvas, context } = createCanvas(2048, 384);
  const random = createRandom(301);
  for (let screen = 0; screen < 4; screen += 1) {
    context.save();
    context.translate(screen * 512, 0);
    const gradient = context.createLinearGradient(0, 0, 0, 384);
    gradient.addColorStop(0, '#0f2226');
    gradient.addColorStop(1, '#071012');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 512, 384);
    const tints = [theme.light.accent, '#d9e6e4', '#e9b872', '#6fa6d8'];
    let indent = 0;
    for (let line = 0; line < 17; line += 1) {
      const y = 26 + line * 20;
      context.globalAlpha = 0.3;
      context.fillStyle = '#5d7b7d';
      context.fillRect(18, y, 12, 5);
      if (random() < 0.14) {
        indent = Math.max(0, indent - 1);
        continue;
      }
      let x = 48 + indent * 26;
      const words = 2 + Math.floor(random() * 4);
      for (let word = 0; word < words && x < 440; word += 1) {
        const width = 22 + random() * 78;
        context.globalAlpha = 0.92;
        context.fillStyle = tints[Math.floor(random() * tints.length)] ?? '#fff';
        context.beginPath();
        context.roundRect(x, y - 2, Math.min(width, 486 - x), 8, 4);
        context.fill();
        x += width + 12;
      }
      const turn = random();
      if (turn < 0.34) indent = Math.min(4, indent + 1);
      else if (turn > 0.72) indent = Math.max(0, indent - 1);
    }
    context.restore();
  }
  return canvasTexture(canvas);
}

type Palette = readonly [string, string, string, string, string];

function paintSea(context: CanvasRenderingContext2D, colors: Palette, random: () => number): void {
  context.fillStyle = colors[4];
  context.beginPath();
  context.arc(345, 118, 46, 0, Math.PI * 2);
  context.fill();
  for (let band = 0; band < 7; band += 1) {
    const base = 178 + band * 33;
    const phase = random() * 6;
    context.fillStyle = [colors[1], colors[2], colors[3]][band % 3] ?? colors[1];
    context.globalAlpha = 0.86;
    context.beginPath();
    context.moveTo(0, 400);
    for (let x = 0; x <= 512; x += 8) {
      context.lineTo(x, base + Math.sin(x / 74 + phase) * 15 + Math.sin(x / 31 + phase * 2) * 5);
    }
    context.lineTo(512, 400);
    context.fill();
  }
}

/** Depth contours around two summits. */
function paintContours(context: CanvasRenderingContext2D, colors: Palette): void {
  for (let ring = 13; ring > 0; ring -= 1) {
    context.beginPath();
    for (let step = 0; step <= 120; step += 1) {
      const angle = (step / 120) * Math.PI * 2;
      const wobble = 1 + 0.16 * Math.sin(angle * 3 + ring * 0.22) + 0.08 * Math.sin(angle * 5 - ring * 0.4);
      const radius = ring * 24 * wobble;
      context.lineTo(236 + ring * 4 + Math.cos(angle) * radius * 1.25, 212 - ring * 2 + Math.sin(angle) * radius);
    }
    context.fillStyle = [colors[1], colors[2], colors[0]][ring % 3] ?? colors[1];
    context.globalAlpha = 0.3;
    context.fill();
    context.globalAlpha = 0.9;
    context.strokeStyle = colors[3];
    context.lineWidth = ring % 4 === 0 ? 2.6 : 1.1;
    context.stroke();
  }
  context.fillStyle = colors[4];
  context.beginPath();
  context.arc(240, 210, 9, 0, Math.PI * 2);
  context.fill();
}

/** Overlapping discs and bars, like a concrete art print. */
function paintShapes(context: CanvasRenderingContext2D, colors: Palette): void {
  context.globalCompositeOperation = 'multiply';
  context.globalAlpha = 0.92;
  const disc = (color: string, x: number, y: number, radius: number, from: number, to: number): void => {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, from, to);
    context.fill();
  };
  disc(colors[1], 196, 200, 124, 0, Math.PI * 2);
  disc(colors[2], 316, 200, 124, Math.PI / 2, Math.PI * 1.5);
  disc(colors[4], 316, 138, 62, 0, Math.PI * 2);
  context.fillStyle = colors[3];
  context.fillRect(72, 318, 368, 12);
  context.fillRect(72, 338, 214, 5);
}

/** Vertical strata of ink with a pale horizon. */
function paintInk(context: CanvasRenderingContext2D, colors: Palette, random: () => number): void {
  for (let x = 40; x < 472; x += 9) {
    const height = 70 + 210 * Math.sin(((x - 40) / 432) * Math.PI) ** 2 * (0.65 + random() * 0.35);
    context.globalAlpha = 0.5 + random() * 0.45;
    context.fillStyle = random() < 0.08 ? colors[4] : random() < 0.4 ? colors[2] : colors[3];
    context.fillRect(x, 212 - height * 0.62, 4 + random() * 4, height);
  }
  context.globalAlpha = 1;
  context.fillStyle = colors[0];
  context.fillRect(0, 214, 512, 5);
}

/** Four abstract prints for image files. They are ornaments, not file contents. */
export function paintArtworks(): THREE.Texture {
  const { canvas, context } = createCanvas(2048, 400);
  const random = createRandom(977);
  const prints: readonly (readonly [Palette, typeof paintSea])[] = [
    [['#e9e2d2', '#8fb5b0', '#386a72', '#1e353b', '#d9795d'], paintSea],
    [['#eae6da', '#a9c4bd', '#5f938f', '#24474b', '#cf6a45'], paintContours],
    [['#efe8da', '#d9a25e', '#3f7d7b', '#2b3335', '#c65a3e'], paintShapes],
    [['#eceae3', '#b9c2bd', '#4c7378', '#22343a', '#d2904a'], paintInk],
  ];
  prints.forEach(([colors, paint], index) => {
    context.save();
    context.beginPath();
    context.rect(index * 512, 0, 512, 400);
    context.clip();
    context.translate(index * 512, 0);
    context.fillStyle = colors[0];
    context.fillRect(0, 0, 512, 400);
    context.save();
    paint(context, colors, random);
    context.restore();
    // Paper grain.
    context.globalAlpha = 0.045;
    for (let i = 0; i < 1500; i += 1) {
      context.fillStyle = random() > 0.5 ? '#fff' : '#000';
      context.fillRect(random() * 512, random() * 400, 2 + random() * 26, 1);
    }
    context.restore();
  });
  return canvasTexture(canvas);
}

/** Soft clouds behind the glass of a laylight. UVs are metres, so it tiles. */
export function paintSkylight(): THREE.Texture {
  const size = 128;
  const clouds = tileableNoise(size, 2, 3, 211);
  const { canvas, context } = createCanvas(size, size);
  const image = context.createImageData(size, size);
  clouds.forEach((value, i) => {
    const light = 226 + value * 34;
    image.data.set([light - 5, light - 1, light + 2, 255], i * 4);
  });
  context.putImageData(image, 0, 0);
  const texture = canvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.setScalar(1 / 9);
  return texture;
}

/** Printed columns for books. */
export function paintPages(theme: MuseumTheme): THREE.Texture {
  const { canvas, context } = createCanvas(512, 384);
  const random = createRandom(55);
  context.fillStyle = theme.surfaces.paper;
  context.fillRect(0, 0, 512, 384);
  for (const left of [34, 290]) {
    context.fillStyle = '#3b3a36';
    context.fillRect(left, 38, 110, 13);
    context.globalAlpha = 0.62;
    for (let line = 0; line < 15; line += 1) {
      if (line % 6 === 5) continue;
      context.fillRect(left, 74 + line * 18, 130 + random() * 58, 5);
    }
    context.globalAlpha = 1;
  }
  return canvasTexture(canvas);
}

/** Light of a ceiling spot grazing a wall. Alpha is unused; it is added to the wall. */
export function paintWallWash(): THREE.Texture {
  const size = 256;
  const { canvas, context } = createCanvas(size, size);
  const image = context.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x / (size - 1)) * 2 - 1;
      const v = y / (size - 1);
      const spread = 0.16 + Math.sqrt(v) * 0.8;
      const radial = Math.max(0, 1 - (u / spread) ** 2);
      const start = Math.min(1, v / 0.1);
      const value = radial ** 1.7 * start * (1 - v) ** 1.25 * Math.min(1, (1 - Math.abs(u)) * 5);
      const offset = (y * size + x) * 4;
      image.data.fill(value * 255, offset, offset + 3);
      image.data[offset + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvasTexture(canvas);
}

/** Soft radial falloff, used for light pools and contact shadows. */
export function paintSoftSpot(): THREE.Texture {
  const { canvas, context } = createCanvas(128, 128);
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.4, 'rgba(255,255,255,0.55)');
  gradient.addColorStop(0.75, 'rgba(255,255,255,0.13)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return canvasTexture(canvas);
}
