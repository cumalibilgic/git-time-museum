import * as THREE from 'three';
import { canvasTexture, createCanvas } from '../materials/paintedTextures.ts';
import { fitText } from '../text.ts';
import type { MuseumTheme } from '../theme.ts';
import type { MuseumScene } from './museumScene.ts';

/** More labels than this would cover the building. */
const MAX_LABELS = 24;

/** Names floating above the halls. They exist only while the overview is open. */
export class OverviewLabels extends THREE.Group {
  constructor(museum: MuseumScene, theme: MuseumTheme, size: number) {
    super();
    const halls = [...museum.state.halls.values()];
    const shown =
      halls.length <= MAX_LABELS
        ? halls
        : halls.filter(({ hall }) => hall.parentId === null || hall.parentId === '').slice(0, MAX_LABELS);
    for (const { hall } of shown) {
      const isAtrium = hall.parentId === null;
      const height = size * (isAtrium ? 0.031 : 0.024);
      const label = createLabel(theme, museum.texts.hall(hall.id), height, isAtrium);
      const { rect } = hall;
      label.position.set((rect.x0 + rect.x1) / 2, hall.height + height * 0.9, (rect.z0 + rect.z1) / 2);
      this.add(label);
    }
  }

  override dispose(): void {
    for (const child of this.children) {
      if (!(child instanceof THREE.Sprite)) continue;
      child.material.map?.dispose();
      child.material.dispose();
    }
  }
}

function createLabel(theme: MuseumTheme, text: string, height: number, isStrong: boolean): THREE.Sprite {
  const { canvas, context } = createCanvas(1, 72);
  const font = `450 40px ${theme.displayFont}`;
  context.font = font;
  const title = fitText(context, text, 460);
  canvas.width = Math.ceil(context.measureText(title).width) + 44;
  context.font = font;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = isStrong ? theme.light.accent : 'rgba(18,24,25,0.86)';
  context.beginPath();
  context.roundRect(0, 0, canvas.width, canvas.height, 10);
  context.fill();
  context.fillStyle = isStrong ? '#06211f' : theme.text.light;
  context.fillText(title, canvas.width / 2, canvas.height / 2 + 3);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: canvasTexture(canvas), depthTest: false, toneMapped: false }),
  );
  sprite.scale.set((height * canvas.width) / canvas.height, height, 1);
  sprite.renderOrder = 5;
  return sprite;
}
