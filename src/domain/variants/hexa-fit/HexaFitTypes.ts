import type { ITimed } from '../../capabilities';
import type { GameState } from '../../engine/GameState';
import type { HexCoord } from '../../geometry/HexCoord';
import type { IPieceShape } from './PieceShape';

/** Cell content of Hexa Fit: the id of the piece that covers the cell. */
export type PieceId = string;

/** Number of 60 degree clockwise turns. */
export type Rotation = 0 | 1 | 2 | 3 | 4 | 5;

export const isRotation = (value: unknown): value is Rotation =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 5;

/** A piece keeps its identity for the whole level. */
export interface FitPiece {
  readonly id: PieceId;
  readonly shape: IPieceShape;
}

/** Moves of docs/specs/game-rules-v1.md: place and remove count as moves; rotate does not. */
export type FitMove =
  | { readonly type: 'place'; readonly pieceId: PieceId; readonly rotation: Rotation; readonly anchor: HexCoord }
  | { readonly type: 'remove'; readonly pieceId: PieceId }
  | { readonly type: 'rotate'; readonly pieceId: PieceId };

export interface FitState extends GameState<PieceId>, ITimed {
  readonly pieces: readonly FitPiece[];
  /** Current orientation of every piece, placed or not. */
  readonly orientations: Readonly<Record<PieceId, Rotation>>;
  /** Anchor of every placed piece; a piece without an entry is in the tray. */
  readonly placements: Readonly<Partial<Record<PieceId, HexCoord>>>;
  /** Place and remove moves made so far. */
  readonly moves: number;
  /** Number of pieces of the level. */
  readonly par: number;
  readonly timeLimitSec: number;
  /** Clock time when the level started. */
  readonly startedAtMs: number;
  /** Time from the start to the last applied move. */
  readonly elapsedMs: number;
  /** Type of the last applied move, so `resolve` can publish its event. */
  readonly lastAction: FitMove['type'] | null;
}

/** Level spec of docs/specs/game-rules-v1.md ("Level file format"). */
export interface FitLevelSpec {
  readonly cells: readonly HexCoord[];
  readonly pieces: readonly { readonly id: PieceId; readonly cells: readonly HexCoord[] }[];
  readonly solution: readonly { readonly pieceId: PieceId; readonly rotation: Rotation; readonly anchor: HexCoord }[];
  readonly timeLimitSec: number;
}
