import type { HexCoord } from '../../../domain/geometry/HexCoord';

/**
 * Pointy-top hex layout. Reference: https://www.redblobgames.com/grids/hexagons/
 * The size is the distance from the hex center to one corner.
 */
export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Bounds {
  readonly minX: number;
  readonly minY: number;
  readonly width: number;
  readonly height: number;
}

const SQRT3 = Math.sqrt(3);

/** Converts an axial coordinate to the pixel position of the hex center. */
export const hexToPixel = (coord: HexCoord, size: number): Point => ({
  x: size * SQRT3 * (coord.q + coord.r / 2),
  y: size * 1.5 * coord.r,
});

/** Returns the 6 corners of a pointy-top hex. The first corner is at -30 degrees. */
export const hexCorners = (center: Point, size: number): Point[] =>
  Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 180) * (60 * i - 30);
    return { x: center.x + size * Math.cos(angle), y: center.y + size * Math.sin(angle) };
  });

/** Returns the box that holds every hex of the board. The SVG viewBox uses it. */
export const boardBounds = (coords: Iterable<HexCoord>, size: number): Bounds => {
  const halfWidth = (SQRT3 / 2) * size;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const coord of coords) {
    const { x, y } = hexToPixel(coord, size);
    minX = Math.min(minX, x - halfWidth);
    maxX = Math.max(maxX, x + halfWidth);
    minY = Math.min(minY, y - size);
    maxY = Math.max(maxY, y + size);
  }
  if (minX === Infinity) return { minX: 0, minY: 0, width: 0, height: 0 };
  return { minX, minY, width: maxX - minX, height: maxY - minY };
};
