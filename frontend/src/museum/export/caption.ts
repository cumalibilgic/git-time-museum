import type { MuseumTheme } from '../theme.ts';
import { fitText } from '../text.ts';

export interface Caption {
  readonly title?: string | undefined;
  readonly eyebrow?: string | undefined;
  readonly lines: readonly string[];
  /** Position of the selected commit in the history, 0..1. */
  readonly progress?: number | undefined;
}

/** Draws a caption bar into an exported picture or video frame. */
export function drawCaption(
  context: CanvasRenderingContext2D,
  theme: MuseumTheme,
  caption: Caption,
): void {
  const { width, height } = context.canvas;
  const unit = Math.min(width / 1.6, height) / 100;
  const margin = unit * 5;
  const lines = caption.lines.filter((line) => line !== '');
  if (!caption.title && !caption.eyebrow && lines.length === 0 && caption.progress === undefined) return;

  const shade = context.createLinearGradient(0, height * 0.6, 0, height);
  shade.addColorStop(0, 'rgba(10,14,15,0)');
  shade.addColorStop(1, 'rgba(10,14,15,0.86)');
  context.fillStyle = shade;
  context.fillRect(0, height * 0.6, width, height * 0.4);

  context.textAlign = 'left';
  context.textBaseline = 'alphabetic';
  const available = width - margin * 2;
  let y = height - margin;
  if (caption.progress !== undefined) {
    context.fillStyle = 'rgba(255,255,255,0.28)';
    context.fillRect(margin, y, available, unit * 0.3);
    context.fillStyle = theme.light.accent;
    context.fillRect(margin, y, available * Math.min(1, Math.max(0, caption.progress)), unit * 0.3);
    y -= unit * 3.4;
  }
  for (const line of [...lines].reverse()) {
    context.fillStyle = 'rgba(243,238,228,0.84)';
    context.font = `400 ${unit * 2.7}px ${theme.displayFont}`;
    context.fillText(fitText(context, line, available), margin, y);
    y -= unit * 4;
  }
  if (caption.title) {
    context.fillStyle = theme.text.light;
    context.font = `300 ${unit * 5.4}px ${theme.displayFont}`;
    context.fillText(fitText(context, caption.title, available), margin, y - unit * 0.5);
    y -= unit * 7.4;
  }
  if (caption.eyebrow) {
    context.fillStyle = theme.light.accent;
    context.font = `500 ${unit * 2.2}px ${theme.displayFont}`;
    context.fillText(fitText(context, caption.eyebrow, available), margin, y);
  }
}

export interface Moment {
  readonly x: number;
  readonly width: number;
  readonly label: string;
  readonly detail: string;
}

/** Labels one half of a picture that compares two commits. */
export function drawMoment(context: CanvasRenderingContext2D, theme: MuseumTheme, moment: Moment): void {
  const { width, height } = context.canvas;
  const unit = Math.min(width / 1.6, height) / 100;
  const { x, label, detail } = moment;
  const padding = unit * 2.4;
  context.textAlign = 'left';
  context.textBaseline = 'alphabetic';
  context.font = `400 ${unit * 2.5}px ${theme.displayFont}`;
  const text = fitText(context, detail, moment.width - unit * 10 - padding * 2);
  const boxWidth = Math.max(context.measureText(text).width, unit * 14) + padding * 2;
  context.fillStyle = 'rgba(14,19,20,0.84)';
  context.beginPath();
  context.roundRect(x + unit * 4, unit * 4, boxWidth, unit * 11.4, unit * 0.8);
  context.fill();
  context.fillStyle = theme.text.light;
  context.fillText(text, x + unit * 4 + padding, unit * 13);
  context.fillStyle = theme.light.accent;
  context.font = `500 ${unit * 3.4}px ${theme.displayFont}`;
  context.fillText(label, x + unit * 4 + padding, unit * 9);
}
