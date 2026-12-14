import type { BoardDirection } from '../../../adapters/input/InputAdapter';
import type { BoardCoord } from '../../../adapters/presenters/CellVisual';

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

export interface ContainerSize {
  readonly width: number;
  readonly height: number;
}

const SQRT3 = Math.sqrt(3);

const normalizeZero = (value: number): number => (Object.is(value, -0) ? 0 : value);

/** Rounds fractional axial coordinates to the nearest hex using cube-coordinate rounding. */
export const axialRound = (qf: number, rf: number): BoardCoord => {
  const sf = -qf - rf;
  let q = Math.round(qf);
  let r = Math.round(rf);
  const s = Math.round(sf);

  const qDiff = Math.abs(q - qf);
  const rDiff = Math.abs(r - rf);
  const sDiff = Math.abs(s - sf);

  if (qDiff > rDiff && qDiff > sDiff) {
    q = -r - s;
  } else if (rDiff > sDiff) {
    r = -q - s;
  }

  return { q: normalizeZero(q), r: normalizeZero(r) };
};

/** Converts an axial coordinate to the pixel position of the hex center. */
export const hexToPixel = (coord: BoardCoord, size: number): Point => ({
  x: size * SQRT3 * (coord.q + coord.r / 2),
  y: size * 1.5 * coord.r,
});

/** Inverse of pointy-top `hexToPixel`: converts SVG/world pixel coordinates to nearest axial hex. */
export const pixelToHex = (point: Point, size: number): BoardCoord => {
  const qf = ((SQRT3 / 3) * point.x - (1 / 3) * point.y) / size;
  const rf = ((2 / 3) * point.y) / size;
  return axialRound(qf, rf);
};

/**
 * Converts a point local to the SVG container into an axial hex coordinate, accounting for
 * `preserveAspectRatio="xMidYMid meet"` scaling and letterboxing.
 */
export const screenPointToHex = (
  localPoint: Point,
  container: ContainerSize,
  bounds: Bounds,
  cellSize: number,
): BoardCoord | null => {
  if (container.width <= 0 || container.height <= 0 || bounds.width <= 0 || bounds.height <= 0) {
    return null;
  }
  const scale = Math.min(container.width / bounds.width, container.height / bounds.height);
  if (scale <= 0) return null;
  const renderedWidth = bounds.width * scale;
  const renderedHeight = bounds.height * scale;
  const offsetX = (container.width - renderedWidth) / 2;
  const offsetY = (container.height - renderedHeight) / 2;

  const svgX = bounds.minX + (localPoint.x - offsetX) / scale;
  const svgY = bounds.minY + (localPoint.y - offsetY) / scale;
  return pixelToHex({ x: svgX, y: svgY }, cellSize);
};

export interface ScreenHexPoint {
  readonly x: number;
  readonly y: number;
  readonly radiusPx: number;
}

/**
 * Exact inverse of `screenPointToHex`: projects an axial hex center into container-local pixels,
 * matching `BoardRenderer`'s `preserveAspectRatio="xMidYMid meet"` letterboxing.
 */
export const hexToScreenPoint = (
  coord: BoardCoord,
  container: ContainerSize,
  bounds: Bounds,
  cellSize: number,
): ScreenHexPoint | null => {
  if (container.width <= 0 || container.height <= 0 || bounds.width <= 0 || bounds.height <= 0) {
    return null;
  }
  const scale = Math.min(container.width / bounds.width, container.height / bounds.height);
  if (scale <= 0) return null;
  const offsetX = (container.width - bounds.width * scale) / 2;
  const offsetY = (container.height - bounds.height * scale) / 2;
  const svgPoint = hexToPixel(coord, cellSize);
  return {
    x: offsetX + (svgPoint.x - bounds.minX) * scale,
    y: offsetY + (svgPoint.y - bounds.minY) * scale,
    radiusPx: cellSize * scale,
  };
};

/**
 * Maps a touch swipe vector `(dx, dy)` in screen coordinates (+x right, +y down)
 * to the nearest of the six pointy-top hex directions, or null if shorter than `minDistance`.
 */
export const swipeToHexDirection = (
  dx: number,
  dy: number,
  minDistance = 24,
): BoardDirection | null => {
  if (Math.hypot(dx, dy) < minDistance) return null;
  const degrees = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (degrees >= -30 && degrees < 30) return 'E';
  if (degrees >= 30 && degrees < 90) return 'SE';
  if (degrees >= 90 && degrees < 150) return 'SW';
  if (degrees >= -90 && degrees < -30) return 'NE';
  if (degrees >= -150 && degrees < -90) return 'NW';
  return 'W';
};

/** Returns the 6 corners of a pointy-top hex. The first corner is at -30 degrees. */
export const hexCorners = (center: Point, size: number): Point[] =>
  Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 180) * (60 * i - 30);
    return { x: center.x + size * Math.cos(angle), y: center.y + size * Math.sin(angle) };
  });

/** Returns the box that holds every hex of the board. The SVG viewBox uses it. */
export const boardBounds = (coords: Iterable<BoardCoord>, size: number): Bounds => {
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
