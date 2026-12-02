import type { IHexBoard } from '../../board/IHexBoard';
import { HexagonShape } from '../../board/HexagonShape';
import { HexBoard } from '../../board/HexBoard';
import type { GameEvent } from '../../engine/GameEvent';
import type { GameOutcome } from '../../engine/GameState';
import type { IGameRules, Resolution } from '../../engine/IGameRules';
import { toKey, type HexAxis, type HexCoord } from '../../geometry/HexCoord';
import { HexGeometry } from '../../geometry/HexGeometry';
import { SeededRandom } from '../../random/SeededRandom';
import type { Color, LinesMove, LinesPiece, LinesState } from './HexaLinesTypes';
import { drawTray } from './PieceCatalog';

export const LINES_RADIUS = 4;
const AXES: readonly HexAxis[] = ['q', 'r', 's'];

const cellsAt = (piece: LinesPiece, anchor: HexCoord): HexCoord[] => piece.cells.map(c => HexGeometry.add(anchor, c));

export const fits = (board: IHexBoard<Color>, piece: LinesPiece, anchor: HexCoord): boolean =>
  cellsAt(piece, anchor).every(c => board.shape.contains(c) && board.isEmpty(c));

const fitsAnywhere = (board: IHexBoard<Color>, piece: LinesPiece): boolean =>
  [...board.shape.coords()].some(anchor => fits(board, piece, anchor));

/**
 * Hexa Lines (assignment 1.1, docs/specs/game-rules-v1.md).
 * Endless: place pieces from a tray of three; full lines on the 3 axes are cleared together.
 */
export class HexaLinesRules implements IGameRules<Color, LinesMove, LinesState> {
  constructor(
    private readonly seed: number,
    private readonly radius = LINES_RADIUS,
  ) {}

  initialState(): LinesState {
    const { tray, rngState } = drawTray(new SeededRandom(this.seed).snapshot());
    return {
      board: new HexBoard<Color>(new HexagonShape(this.radius)),
      score: 0,
      outcome: 'playing',
      tray,
      streak: 0,
      lastPlaced: 0,
      rngState,
    };
  }

  validate(state: LinesState, move: LinesMove): string | null {
    const piece = state.tray[move.pieceIndex];
    if (piece === undefined || piece === null) return 'move.noPiece';
    return fits(state.board, piece, move.anchor) ? null : 'move.pieceDoesNotFit';
  }

  apply(state: LinesState, move: LinesMove): LinesState {
    const piece = state.tray[move.pieceIndex]!;
    let board = state.board;
    for (const cell of cellsAt(piece, move.anchor)) board = board.with(cell, piece.color);

    let tray = state.tray.map((p, i) => (i === move.pieceIndex ? null : p));
    let rngState = state.rngState;
    if (tray.every(p => p === null)) ({ tray, rngState } = drawTray(rngState));

    return { ...state, board, tray, rngState, lastPlaced: piece.cells.length };
  }

  resolve(state: LinesState): Resolution<LinesState> {
    const cleared = new Map<string, HexCoord>();
    let lines = 0;
    for (const axis of AXES) {
      for (let index = -this.radius; index <= this.radius; index++) {
        const line = [...state.board.line(axis, index)];
        if (line.length > 0 && line.every(c => !state.board.isEmpty(c))) {
          lines++;
          for (const c of line) cleared.set(toKey(c), c);
        }
      }
    }
    if (lines === 0) return { state: { ...state, streak: 0 }, events: [] };

    let board = state.board;
    for (const c of cleared.values()) board = board.with(c, undefined);
    const events: GameEvent[] = [{ type: 'LineCleared', lines, cells: cleared.size }];
    return { state: { ...state, board, streak: state.streak + 1 }, events };
  }

  outcome(state: LinesState): GameOutcome {
    const remaining = state.tray.filter((p): p is LinesPiece => p !== null);
    return remaining.some(p => fitsAnywhere(state.board, p)) ? 'playing' : 'defeat';
  }
}
