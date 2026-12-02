import type { HexCoord } from '../../geometry/HexCoord';
import { SeededRandom } from '../../random/SeededRandom';
import type { Color, LinesPiece } from './HexaLinesTypes';

const c = (q: number, r: number): HexCoord => ({ q, r });

/** Fixed catalogue of connected polyhexes, 1 to 5 cells (assignment 1.1). */
export const SHAPES: ReadonlyArray<{ readonly id: string; readonly cells: readonly HexCoord[] }> = [
  { id: 'mono', cells: [c(0, 0)] },
  { id: 'duo-e', cells: [c(0, 0), c(1, 0)] },
  { id: 'duo-se', cells: [c(0, 0), c(0, 1)] },
  { id: 'duo-ne', cells: [c(0, 0), c(1, -1)] },
  { id: 'tri-line-e', cells: [c(0, 0), c(1, 0), c(2, 0)] },
  { id: 'tri-line-se', cells: [c(0, 0), c(0, 1), c(0, 2)] },
  { id: 'tri-line-ne', cells: [c(0, 0), c(1, -1), c(2, -2)] },
  { id: 'tri-triangle-down', cells: [c(0, 0), c(1, 0), c(0, 1)] },
  { id: 'tri-triangle-up', cells: [c(0, 0), c(1, 0), c(1, -1)] },
  { id: 'tri-bend', cells: [c(0, 0), c(1, 0), c(1, 1)] },
  { id: 'quad-line-e', cells: [c(0, 0), c(1, 0), c(2, 0), c(3, 0)] },
  { id: 'quad-line-se', cells: [c(0, 0), c(0, 1), c(0, 2), c(0, 3)] },
  { id: 'quad-line-ne', cells: [c(0, 0), c(1, -1), c(2, -2), c(3, -3)] },
  { id: 'quad-rhombus', cells: [c(0, 0), c(1, 0), c(0, 1), c(1, 1)] },
  { id: 'quad-arc', cells: [c(0, 0), c(1, 0), c(2, -1), c(2, 0)] },
  { id: 'penta-line-e', cells: [c(0, 0), c(1, 0), c(2, 0), c(3, 0), c(4, 0)] },
  { id: 'penta-crown', cells: [c(0, 0), c(1, 0), c(2, 0), c(0, 1), c(1, 1)] },
  { id: 'penta-hook', cells: [c(0, 0), c(0, 1), c(0, 2), c(1, 2), c(2, 1)] },
];

export const COLORS: readonly Color[] = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];

/** Draws a full tray of three pieces from the generator state; returns the pieces and the new state. */
export const drawTray = (rngState: number): { tray: LinesPiece[]; rngState: number } => {
  const rng = new SeededRandom(0);
  rng.restore(rngState);
  const tray: LinesPiece[] = [];
  for (let i = 0; i < 3; i++) {
    const shape = SHAPES[rng.nextInt(SHAPES.length)]!;
    const color = COLORS[rng.nextInt(COLORS.length)]!;
    tray.push({ shapeId: shape.id, cells: shape.cells, color });
  }
  return { tray, rngState: rng.snapshot() };
};
