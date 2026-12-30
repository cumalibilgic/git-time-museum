import * as THREE from 'three';
import type { MuseumTheme } from '../theme.ts';
import { createRandom } from './noise.ts';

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

/** Four abstract sea and strata compositions for image files. */
export function paintArtworks(): THREE.Texture {
  const { canvas, context } = createCanvas(2048, 400);
  const random = createRandom(977);
  const palettes = [
    ['#e8dcc3', '#c8a878', '#2f6f73', '#17363b', '#d9795d'],
    ['#dfe6e2', '#8fb5b0', '#386a72', '#20323c', '#e2b45c'],
    ['#efe3d3', '#d99a72', '#8c4a45', '#33303a', '#5d8d8a'],
    ['#e4e2da', '#a7b39a', '#5f7d62', '#29403a', '#c9683f'],
  ];
  palettes.forEach((colors, index) => {
    context.save();
    context.beginPath();
    context.rect(index * 512, 0, 512, 400);
    context.clip();
    context.translate(index * 512, 0);
    context.fillStyle = colors[0] ?? '#eee';
    context.fillRect(0, 0, 512, 400);
    context.fillStyle = colors[4] ?? '#c60';
    context.beginPath();
    context.arc(130 + random() * 250, 105 + random() * 40, 38 + random() * 26, 0, Math.PI * 2);
    context.fill();
    for (let band = 0; band < 7; band += 1) {
      const base = 150 + band * 36;
      const phase = random() * 6;
      context.fillStyle = colors[1 + (band % 3)] ?? '#888';
      context.globalAlpha = 0.86;
      context.beginPath();
      context.moveTo(0, 400);
      for (let x = 0; x <= 512; x += 8) {
        const wave = Math.sin(x / 74 + phase) * 17 + Math.sin(x / 31 + phase * 2) * 6;
        context.lineTo(x, base + wave);
      }
      context.lineTo(512, 400);
      context.fill();
    }
    context.globalAlpha = 0.05;
    for (let i = 0; i < 1500; i += 1) {
      context.fillStyle = random() > 0.5 ? '#fff' : '#000';
      context.fillRect(random() * 512, random() * 400, 2 + random() * 26, 1);
    }
    context.restore();
  });
  return canvasTexture(canvas);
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
