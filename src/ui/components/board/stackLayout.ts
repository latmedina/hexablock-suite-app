import type { Point } from './hexLayout';

/** The renderer draws only the top tiles of a high stack; the badge still shows the full count. */
export const MAX_VISIBLE_TILES = 8;

/** How flat a tile looks: a hexagonal chip seen slightly from above. */
const TILT = 0.5;

export interface StackTile {
  /** Index in the original stack, bottom = 0. */
  readonly index: number;
  /** Top face (a squashed hexagon). */
  readonly face: readonly Point[];
  /** Side band under the face, drawn darker so the tile reads as a chip. */
  readonly side: readonly Point[];
}

export interface StackLayout {
  readonly tiles: readonly StackTile[];
  /** Soft shadow under the tower (ellipse centre and radii). */
  readonly shadow: { readonly center: Point; readonly rx: number; readonly ry: number };
  /** Where the count bubble goes (upper right of the cell). */
  readonly badge: Point;
  readonly badgeRadius: number;
}

const flatHex = (center: Point, radius: number): Point[] =>
  Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 180) * (60 * i);
    return { x: center.x + radius * Math.cos(angle), y: center.y + radius * TILT * Math.sin(angle) };
  });

/**
 * Lays a Hexa Sort stack out as a tower of hexagonal chips inside one board cell (pure geometry,
 * no React): every visible tile shows its colour as a band, the top tile shows its whole face, so
 * the player sees which colours the stack holds and which colour is on top.
 */
export const layoutStack = (center: Point, size: number, count: number): StackLayout => {
  const visible = Math.min(count, MAX_VISIBLE_TILES);
  const radius = size * 0.62;
  const thickness = Math.min(size * 0.17, (size * 0.8) / Math.max(visible, 1));
  const height = thickness * visible;
  const baseY = center.y + height / 2 + radius * TILT * 0.15;
  const first = count - visible;

  const tiles = Array.from({ length: visible }, (_, i) => {
    const topY = baseY - thickness * (i + 1);
    const face = flatHex({ x: center.x, y: topY }, radius);
    const bottom = flatHex({ x: center.x, y: topY + thickness }, radius);
    // side band = lower half of the face outline joined to the lower half of the outline one tile down
    const side = [face[0], face[1], face[2], face[3], bottom[3], bottom[2], bottom[1], bottom[0]].filter(
      (p): p is Point => p !== undefined,
    );
    return { index: first + i, face, side };
  });

  return {
    tiles,
    shadow: { center: { x: center.x + size * 0.06, y: baseY + size * 0.04 }, rx: radius * 1.02, ry: radius * TILT * 1.1 },
    badge: { x: center.x + size * 0.5, y: center.y - size * 0.52 },
    badgeRadius: size * 0.27,
  };
};

/** Darker shade of a #rrggbb colour for the side of a tile (other colour strings pass through). */
export const shade = (colour: string, factor = 0.72): string => {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour);
  if (m === null) return colour;
  const part = (hex: string | undefined) =>
    Math.round(Number.parseInt(hex ?? '0', 16) * factor)
      .toString(16)
      .padStart(2, '0');
  return `#${part(m[1])}${part(m[2])}${part(m[3])}`;
};
