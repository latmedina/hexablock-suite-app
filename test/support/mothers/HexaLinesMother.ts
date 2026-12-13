import type { IHexBoard } from '../../../src/domain/board';
import type { HexAxis, HexCoord } from '../../../src/domain/geometry/HexCoord';
import {
  HexaLinesRules,
  SHAPES,
  type Color,
  type LinesPiece,
  type LinesState,
} from '../../../src/domain/variants/hexa-lines';

const fillBoard = (
  board: IHexBoard<Color>,
  coords: Iterable<HexCoord>,
  skip: readonly HexCoord[] = [],
): IHexBoard<Color> => {
  let next = board;
  for (const c of coords) {
    if (!skip.some(s => s.q === c.q && s.r === c.r)) next = next.with(c, 'gray');
  }
  return next;
};

const axisCells = (board: IHexBoard<Color>, axis: HexAxis, index: number): HexCoord[] => [
  ...board.line(axis, index),
];

/**
 * Layer 3 — Object Mother for Hexa Lines states and pieces.
 * Static factories returning fresh immutable domain objects per call.
 */
export class HexaLinesMother {
  static piece(shapeId: string, color: Color = 'red'): LinesPiece {
    const shape = SHAPES.find(s => s.id === shapeId)!;
    return { shapeId, cells: [...shape.cells], color };
  }

  static overlappingCellState(): LinesState {
    const start = new HexaLinesRules(1).initialState();
    return {
      ...start,
      board: start.board.with({ q: 1, r: 0 }, 'gray'),
      tray: [HexaLinesMother.piece('duo-e'), null, null],
    };
  }

  static outOfBoundsPieceState(): LinesState {
    const start = new HexaLinesRules(1).initialState();
    return {
      ...start,
      tray: [HexaLinesMother.piece('quad-line-e'), null, null],
    };
  }

  static usedFirstSlotState(): LinesState {
    const start = new HexaLinesRules(1).initialState();
    return {
      ...start,
      tray: [null, HexaLinesMother.piece('mono'), null],
    };
  }

  static threeAxesReadyToClearState(): LinesState {
    const start = new HexaLinesRules(1).initialState();
    const origin = { q: 0, r: 0 };
    const axes = [
      ...axisCells(start.board, 'q', 0),
      ...axisCells(start.board, 'r', 0),
      ...axisCells(start.board, 's', 0),
    ];
    return {
      ...start,
      board: fillBoard(start.board, axes, [origin]),
      tray: [HexaLinesMother.piece('mono'), null, null],
    };
  }

  static streakResetState(): LinesState {
    const start = new HexaLinesRules(1).initialState();
    return {
      ...start,
      streak: 4,
      tray: [HexaLinesMother.piece('tri-line-e'), HexaLinesMother.piece('mono'), null],
    };
  }

  static lastTrayPieceState(): LinesState {
    const start = new HexaLinesRules(5).initialState();
    return {
      ...start,
      tray: [null, null, HexaLinesMother.piece('mono')],
    };
  }

  static noPieceFitsDefeatState(): LinesState {
    const start = new HexaLinesRules(1).initialState();
    const holes = [{ q: 0, r: 0 }, { q: 2, r: 0 }, { q: -2, r: 2 }];
    return {
      ...start,
      board: fillBoard(start.board, start.board.shape.coords(), holes),
      tray: [HexaLinesMother.piece('duo-e'), HexaLinesMother.piece('duo-se'), null],
    };
  }

  static onePieceFitsState(): LinesState {
    const start = new HexaLinesRules(1).initialState();
    const holes = [{ q: 0, r: 0 }, { q: 2, r: 0 }];
    return {
      ...start,
      board: fillBoard(start.board, start.board.shape.coords(), holes),
      tray: [HexaLinesMother.piece('duo-e'), HexaLinesMother.piece('mono'), null],
    };
  }

  static thirdStreakScoringState(): LinesState {
    return { lastPlaced: 4, streak: 3 } as LinesState;
  }
}
