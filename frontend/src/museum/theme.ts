import type { FileKind } from '@git-time-museum/shared';

/**
 * Everything that gives the museum its look. A new visual theme is another
 * object of this shape; no scene code refers to concrete colours.
 */
export interface MuseumTheme {
  readonly name: string;
  readonly surfaces: {
    readonly wall: string;
    readonly concrete: string;
    readonly floor: string;
    readonly ceiling: string;
    readonly feature: string;
    readonly metal: string;
    readonly wood: string;
    readonly stone: string;
    readonly paper: string;
    readonly brass: string;
  };
  readonly light: {
    readonly daylight: string;
    readonly spot: string;
    readonly accent: string;
    readonly sky: string;
    readonly night: string;
  };
  readonly status: {
    readonly added: string;
    readonly modified: string;
    readonly renamed: string;
    readonly departed: string;
  };
  /** Small tint used on labels to tell exhibit families apart. */
  readonly kinds: Readonly<Record<FileKind, string>>;
  readonly text: { readonly dark: string; readonly light: string; readonly muted: string };
  readonly displayFont: string;
}

export const STONE_THEME: MuseumTheme = {
  name: 'stone',
  surfaces: {
    wall: '#e7dfd1',
    concrete: '#cdc8be',
    floor: '#867e71',
    ceiling: '#f7f3ea',
    feature: '#3a4647',
    metal: '#3a4143',
    wood: '#8f6847',
    stone: '#d9d3c7',
    paper: '#f4eee2',
    brass: '#b3925c',
  },
  light: {
    daylight: '#fff1dc',
    spot: '#ffdcae',
    accent: '#35c9bd',
    sky: '#e3edf2',
    night: '#0d1213',
  },
  status: { added: '#35e0cf', modified: '#ffb454', renamed: '#8fb4ff', departed: '#ff6f5e' },
  kinds: {
    script: '#2c7f9e',
    python: '#b7862c',
    code: '#5a6470',
    style: '#a2537f',
    document: '#7a6a4f',
    image: '#4c7d5c',
    config: '#6a5a9c',
    test: '#1f8f84',
    other: '#77736b',
  },
  text: { dark: '#1d2223', light: '#f3eee4', muted: '#54524b' },
  displayFont: '"Jost Variable", "Century Gothic", sans-serif',
};
