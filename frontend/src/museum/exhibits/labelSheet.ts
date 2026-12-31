import * as THREE from 'three';
import { extensionOf, FILE_KIND_LABELS } from '@git-time-museum/shared';
import { canvasTexture, createCanvas } from '../materials/paintedTextures.ts';
import type { LabelContent } from '../scene/museumScene.ts';
import { fitText } from '../text.ts';
import type { MuseumTheme } from '../theme.ts';

export const PLATE = { width: 1.18, height: 0.3 } as const;
const CELL = { width: 512, height: 130 } as const;
const COLUMNS = 2;

export interface PlacedLabel extends LabelContent {
  readonly matrix: THREE.Matrix4;
}

/** Name, kind and a coloured tab with the extension of the file. */
function paintPlate(
  context: CanvasRenderingContext2D,
  theme: MuseumTheme,
  { title, kind }: LabelContent,
  x: number,
  y: number,
): void {
  const tab = 86;
  context.fillStyle = theme.surfaces.paper;
  context.fillRect(x, y, CELL.width, CELL.height);
  context.fillStyle = theme.kinds[kind];
  context.fillRect(x, y, tab, CELL.height);
  context.textBaseline = 'middle';
  const extension = extensionOf(title).slice(0, 5).toUpperCase();
  if (extension) {
    context.fillStyle = '#fff';
    context.textAlign = 'center';
    context.font = `500 ${extension.length > 3 ? 25 : 32}px ${theme.displayFont}`;
    context.fillText(extension, x + tab / 2, y + CELL.height / 2 + 2);
    context.textAlign = 'left';
  }
  context.fillStyle = theme.text.dark;
  context.font = `500 50px ${theme.displayFont}`;
  context.fillText(fitText(context, title, CELL.width - tab - 40), x + tab + 20, y + 51);
  context.fillStyle = theme.text.muted;
  context.font = `500 30px ${theme.displayFont}`;
  context.fillText(FILE_KIND_LABELS[kind], x + tab + 21, y + 100);
}

/** All name plates of one hall, drawn into one texture and one mesh. */
export class LabelSheet extends THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  constructor(theme: MuseumTheme, labels: readonly PlacedLabel[]) {
    const rows = Math.max(1, Math.ceil(labels.length / COLUMNS));
    const { canvas, context } = createCanvas(CELL.width * COLUMNS, CELL.height * rows);
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const index: number[] = [];
    const corner = new THREE.Vector3();
    const normal = new THREE.Vector3();

    labels.forEach((label, i) => {
      const column = i % COLUMNS;
      const row = Math.floor(i / COLUMNS);
      const x = column * CELL.width;
      const y = row * CELL.height;
      paintPlate(context, theme, label, x, y);

      const base = positions.length / 3;
      normal.set(0, 0, 1).transformDirection(label.matrix);
      for (const [cx, cy] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
        corner
          .set((cx - 0.5) * PLATE.width, (cy - 0.5) * PLATE.height, 0)
          .applyMatrix4(label.matrix);
        positions.push(corner.x, corner.y, corner.z);
        normals.push(normal.x, normal.y, normal.z);
        uvs.push((column + cx) / COLUMNS, 1 - (row + 1 - cy) / rows);
      }
      index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(index);
    const map = canvasTexture(canvas);
    super(
      geometry,
      new THREE.MeshStandardMaterial({
        map,
        roughness: 0.75,
        emissive: '#ffffff',
        emissiveMap: map,
        emissiveIntensity: 0.22,
      }),
    );
  }

  override dispose(): void {
    this.geometry.dispose();
    this.material.map?.dispose();
    this.material.dispose();
  }
}
