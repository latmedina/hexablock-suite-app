import type { BoardViewModel, CellVisual } from '../../src/adapters/presenters';
import { CustomShape, HexagonShape } from '../../src/domain/board';
import type { IBoardShape } from '../../src/domain/board';
import type { HexCoord } from '../../src/domain/geometry/HexCoord';

/** Hand-written view models for the BoardRenderer, as render-contract-v1 asks. */
const viewModel = (shape: IBoardShape, visualAt: (coord: HexCoord) => CellVisual = () => ({ kind: 'empty' })): BoardViewModel => ({
  shape,
  cells: [...shape.coords()].map(coord => ({ coord, visual: visualAt(coord) })),
});

/** Radius 2 (19 cells) with one cell of each kind: Lines/Merge fill and Sort stack. */
export const radius2ViewModel = (): BoardViewModel =>
  viewModel(new HexagonShape(2), ({ q, r }) => {
    if (q === 0 && r === 0) return { kind: 'fill', color: 'tile-8', label: '8' };
    if (q === 1 && r === -1) return { kind: 'stack', layers: ['red', 'red', 'blue'], label: '3', emphasis: 'selected' };
    if (q === -1 && r === 0) return { kind: 'fill', color: 'green', emphasis: 'preview' };
    return { kind: 'empty' };
  });

/** Radius 4 (61 empty cells), the Hexa Lines board. */
export const radius4ViewModel = (): BoardViewModel => viewModel(new HexagonShape(4));

/** Irregular figure (Hexa Fit style): 7 cells in an L shape with one piece placed. */
export const IRREGULAR_COORDS: readonly HexCoord[] = [
  { q: 0, r: 0 }, { q: 1, r: 0 }, { q: 2, r: 0 }, { q: 3, r: 0 },
  { q: 0, r: 1 }, { q: 0, r: 2 }, { q: -1, r: 3 },
];

export const irregularViewModel = (): BoardViewModel =>
  viewModel(new CustomShape(IRREGULAR_COORDS), ({ q, r }) =>
    q === 0 && r === 0 ? { kind: 'fill', color: 'piece-1' } : { kind: 'empty', emphasis: q === 3 ? 'invalid' : 'none' });
