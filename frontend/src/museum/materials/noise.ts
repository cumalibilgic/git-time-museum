/** Small seeded generator, so that textures look the same on every start. */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashText(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  }
  return hash >>> 0;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Tileable value noise in the range 0..1, summed over several octaves. */
export function tileableNoise(
  size: number,
  cells: number,
  octaves: number,
  seed: number,
  stretch = 1,
): Float32Array {
  const field = new Float32Array(size * size);
  const left = new Uint16Array(size);
  const blend = new Float32Array(size);
  let amplitude = 1;
  let total = 0;
  for (let octave = 0; octave < octaves; octave += 1) {
    const columns = cells * 2 ** octave;
    const rows = Math.max(1, Math.round(columns / stretch));
    const random = createRandom(seed + octave * 101);
    const lattice = Float32Array.from({ length: columns * rows }, random);
    for (let x = 0; x < size; x += 1) {
      const u = (x / size) * columns;
      left[x] = Math.floor(u);
      blend[x] = smooth(u % 1);
    }
    // One row of the lattice at the height of the current line, with its first
    // value repeated at the end so that the texture tiles.
    const line = new Float32Array(columns + 1);
    for (let y = 0; y < size; y += 1) {
      const v = (y / size) * rows;
      const row = Math.floor(v);
      const mix = smooth(v - row);
      const top = (row % rows) * columns;
      const bottom = ((row + 1) % rows) * columns;
      for (let i = 0; i < columns; i += 1) {
        const from = lattice[top + i] as number;
        line[i] = (from + ((lattice[bottom + i] as number) - from) * mix) * amplitude;
      }
      line[columns] = line[0] as number;
      const start = y * size;
      for (let x = 0; x < size; x += 1) {
        const column = left[x] as number;
        const from = line[column] as number;
        field[start + x] =
          (field[start + x] as number) +
          from +
          ((line[column + 1] as number) - from) * (blend[x] as number);
      }
    }
    total += amplitude;
    amplitude *= 0.5;
  }
  for (let i = 0; i < field.length; i += 1) field[i] = (field[i] as number) / total;
  return field;
}
