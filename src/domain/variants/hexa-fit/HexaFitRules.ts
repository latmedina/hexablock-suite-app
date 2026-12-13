import type { IHexBoard } from '../../board/IHexBoard';
import type { GameOutcome } from '../../engine/GameState';
import type { IGameRules, Resolution } from '../../engine/IGameRules';
import type { HexCoord } from '../../geometry/HexCoord';
import type { IClock } from '../../time/IClock';
import { FitLevelBuilder } from './FitLevelBuilder';
import { isRotation, type FitLevelSpec, type FitMove, type FitPiece, type FitState, type PieceId, type Rotation } from './HexaFitTypes';
import { footprint } from './PieceShape';

/** True when every cell of the figure holds a piece. */
export const isFigureCovered = (board: IHexBoard<PieceId>): boolean => [...board.shape.coords()].every(cell => !board.isEmpty(cell));

const nextRotation = (rotation: Rotation): Rotation => ((rotation + 1) % 6) as Rotation;

/** Reason key when the cells do not fit; cells of the piece `self` do not count as overlap. */
const fitReason = (board: IHexBoard<PieceId>, cells: readonly HexCoord[], self: PieceId): string | null => {
  for (const cell of cells) if (!board.shape.contains(cell)) return 'move.outsideBoard';
  for (const cell of cells) {
    const occupant = board.get(cell);
    if (occupant !== undefined && occupant !== self) return 'move.cellOccupied';
  }
  return null;
};

const paint = (board: IHexBoard<PieceId>, cells: readonly HexCoord[], cell: PieceId | undefined): IHexBoard<PieceId> =>
  cells.reduce((next, coord) => next.with(coord, cell), board);

/**
 * Hexa Fit (assignment 1.2, docs/specs/game-rules-v1.md).
 * Place, remove and rotate pieces until they cover the figure exactly. There is no defeat.
 */
export class HexaFitRules implements IGameRules<PieceId, FitMove, FitState> {
  constructor(
    private readonly level: FitLevelSpec,
    private readonly clock: IClock,
  ) {}

  initialState(): FitState {
    return FitLevelBuilder.initialState(this.level, this.clock.now());
  }

  validate(state: FitState, move: FitMove): string | null {
    const piece = state.pieces.find(p => p.id === move.pieceId);
    if (piece === undefined) return 'move.noPiece';
    const anchor = state.placements[piece.id];

    switch (move.type) {
      case 'place':
        if (anchor !== undefined) return 'move.pieceAlreadyPlaced';
        if (!isRotation(move.rotation)) return 'move.invalidRotation';
        return fitReason(state.board, footprint(piece.shape, move.rotation, move.anchor), piece.id);
      case 'remove':
        return anchor === undefined ? 'move.pieceNotPlaced' : null;
      case 'rotate':
        if (anchor === undefined) return null;
        return fitReason(state.board, footprint(piece.shape, nextRotation(this.rotationOf(state, piece)), anchor), piece.id);
    }
  }

  apply(state: FitState, move: FitMove): FitState {
    const piece = state.pieces.find(p => p.id === move.pieceId)!;
    const rotation = this.rotationOf(state, piece);
    const anchor = state.placements[piece.id];
    const timed = { ...state, elapsedMs: this.clock.now() - state.startedAtMs, lastAction: move.type };

    switch (move.type) {
      case 'place':
        return {
          ...timed,
          board: paint(state.board, footprint(piece.shape, move.rotation, move.anchor), piece.id),
          orientations: { ...state.orientations, [piece.id]: move.rotation },
          placements: { ...state.placements, [piece.id]: move.anchor },
          moves: state.moves + 1,
        };
      case 'remove': {
        const { [piece.id]: _removed, ...placements } = state.placements;
        return {
          ...timed,
          board: paint(state.board, footprint(piece.shape, rotation, anchor!), undefined),
          placements,
          moves: state.moves + 1,
        };
      }
      case 'rotate': {
        const next = nextRotation(rotation);
        const board =
          anchor === undefined
            ? state.board
            : paint(paint(state.board, footprint(piece.shape, rotation, anchor), undefined), footprint(piece.shape, next, anchor), piece.id);
        return { ...timed, board, orientations: { ...state.orientations, [piece.id]: next } };
      }
    }
  }

  /** Nothing to resolve: Hexa Fit only checks exact cover. Rotation publishes its event. */
  resolve(state: FitState): Resolution<FitState> {
    return { state, events: state.lastAction === 'rotate' ? [{ type: 'PieceRotated' }] : [] };
  }

  outcome(state: FitState): GameOutcome {
    return isFigureCovered(state.board) ? 'victory' : 'playing';
  }

  private rotationOf(state: FitState, piece: FitPiece): Rotation {
    return state.orientations[piece.id] ?? 0;
  }
}
