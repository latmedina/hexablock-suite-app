import type { CellEmphasis, ColorToken } from '../../../adapters/presenters/CellVisual';

/**
 * Maps the theme keys of CellVisual to real colours.
 * Inject another theme for dark mode or colour-blind palettes.
 */
export interface BoardTheme {
  readonly emptyFill: string;
  /** Lighter inner hex of an empty cell, so it reads as a slot sunk into the board. */
  readonly wellFill: string;
  readonly stroke: string;
  readonly label: string;
  /** Colour for a token that is not in `colors`. */
  readonly fallback: string;
  readonly colors: Readonly<Record<ColorToken, string>>;
  readonly emphasis: Readonly<Record<Exclude<CellEmphasis, 'none'>, string>>;
}

const TILE_COLORS: Readonly<Record<number, string>> = {
  2: '#eee4da', 4: '#ede0c8', 8: '#f2b179', 16: '#f59563', 32: '#f67c5f', 64: '#f65e3b',
  128: '#edcf72', 256: '#edcc61', 512: '#edc850', 1024: '#edc53f', 2048: '#edc22e',
};

const PIECE_COLORS: readonly string[] = [
  '#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4', '#42d4f4', '#f032e6', '#bfef45',
  '#469990', '#9a6324', '#800000', '#000075', '#808000', '#ffd8b1', '#dcbeff',
];

export const defaultBoardTheme: BoardTheme = {
  emptyFill: '#c9ced6',
  wellFill: '#e4e7ec',
  stroke: '#8a919c',
  label: '#1f2933',
  fallback: '#9aa5b1',
  colors: {
    red: '#e53935', orange: '#fb8c00', yellow: '#fdd835', green: '#43a047', blue: '#1e88e5', purple: '#8e24aa',
    ...Object.fromEntries(Object.entries(TILE_COLORS).map(([value, colour]) => [`tile-${value}`, colour])),
    ...Object.fromEntries(PIECE_COLORS.map((colour, i) => [`piece-${i + 1}`, colour])),
  },
  emphasis: { preview: '#16a34a', invalid: '#dc2626', selected: '#ffb300' },
};

/** Returns the real colour of a theme key, or the fallback colour for an unknown key. */
export const resolveColor = (theme: BoardTheme, token: ColorToken): string => theme.colors[token] ?? theme.fallback;
