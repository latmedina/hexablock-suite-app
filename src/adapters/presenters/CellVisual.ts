import type { IBoardShape, IHexBoard } from '../../domain/board/IHexBoard';
import type { HexCoord } from '../../domain/geometry/HexCoord';

/** Axial coordinate exposed across the Layer 3 -> Layer 4 (UI) boundary. */
export interface BoardCoord {
  readonly q: number;
  readonly r: number;
}

/** Stable string key (`q,r`) for a board coordinate, owned by the Adapter -> UI boundary. */
export const coordKey = (coord: BoardCoord): string => `${coord.q},${coord.r}`;

/**
 * Theme key, never a hex value: 'red', 'piece-3', 'tile-2048'.
 * The UI theme maps each key to a real colour (light/dark, colour-blind palettes).
 */
export type ColorToken = string;

/** Extra state the renderer may show on a cell (drag preview, rejected drop, selection). */
export type CellEmphasis = 'none' | 'preview' | 'invalid' | 'selected';

/**
 * What the BoardRenderer draws in ONE cell. This is the whole render contract:
 * the renderer never sees Color, PieceId, ColorStack or Tile, only these three shapes.
 *
 *  - Hexa Lines → fill (color)
 *  - Hexa Fit   → fill (piece colour 'piece-<n>'), empty figure cells → empty
 *  - Hexa Sort  → stack (layers bottom → top, optional label with the count)
 *  - Hexa Merge → fill ('tile-<value>') + label with the number
 */
export type CellVisual =
  | { readonly kind: 'empty'; readonly emphasis?: CellEmphasis }
  | { readonly kind: 'fill'; readonly color: ColorToken; readonly label?: string; readonly emphasis?: CellEmphasis }
  | { readonly kind: 'stack'; readonly layers: readonly ColorToken[]; readonly label?: string; readonly emphasis?: CellEmphasis };

/** One per variant, registered next to its factory in src/main/variants.ts (Strategy). */
export interface ICellPresenter<TCell> {
  present(cell: TCell | undefined, coord: HexCoord): CellVisual;
}

/** Plain data the BoardRenderer receives. No game logic, no TCell. */
export interface BoardViewModel {
  readonly shape: IBoardShape;
  readonly cells: ReadonlyArray<{ readonly coord: BoardCoord; readonly visual: CellVisual }>;
}

/** Converts any HexBoard<TCell> into the renderer's view model through the variant's presenter. */
export const toBoardViewModel = <TCell>(board: IHexBoard<TCell>, presenter: ICellPresenter<TCell>): BoardViewModel => ({
  shape: board.shape,
  cells: [...board.shape.coords()].map(coord => ({ coord, visual: presenter.present(board.get(coord), coord) })),
});
