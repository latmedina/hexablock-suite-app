import type { GameState } from '../../engine/GameState';
import type { HexCoord } from '../../geometry/HexCoord';

/** Cell content of Hexa Lines: a colour theme key ('red', 'blue', ...). */
export type Color = string;

/** A polyhex of 1–5 cells, relative to its anchor (0,0). Not rotated by the player. */
export interface LinesPiece {
  readonly shapeId: string;
  readonly cells: readonly HexCoord[];
  readonly color: Color;
}

export interface LinesMove {
  /** 0, 1 or 2: the tray slot of the piece. */
  readonly pieceIndex: number;
  /** Board cell where the piece's (0,0) lands. */
  readonly anchor: HexCoord;
}

export interface LinesState extends GameState<Color> {
  /** Three slots; a used slot is null until the whole tray is refilled. */
  readonly tray: readonly (LinesPiece | null)[];
  /** Consecutive turns that cleared at least one line. */
  readonly streak: number;
  /** Cells placed by the last move (for scoring). */
  readonly lastPlaced: number;
  /** Seeded generator state (see docs/specs/engine-v1.md). */
  readonly rngState: number;
}
