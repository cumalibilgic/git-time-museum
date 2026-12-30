/** Shortens a text until it fits, measured with the font of the context. */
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
