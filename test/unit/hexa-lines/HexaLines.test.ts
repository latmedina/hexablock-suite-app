import type { IHexBoard } from '../../../src/domain/board';
import type { HexAxis, HexCoord } from '../../../src/domain/geometry/HexCoord';
import { HexGeometry } from '../../../src/domain/geometry/HexGeometry';
import {
  HexaLinesFactory,
  HexaLinesRules,
  LineClearScoring,
  SHAPES,
  type Color,
  type LinesPiece,
  type LinesState,
} from '../../../src/domain/variants/hexa-lines';

const piece = (shapeId: string, color = 'red'): LinesPiece => {
  const shape = SHAPES.find(s => s.id === shapeId)!;
  return { shapeId, cells: shape.cells, color };
};
const lineOf = (board: IHexBoard<Color>, axis: HexAxis, index: number): HexCoord[] => [...board.line(axis, index)];
const fill = (board: IHexBoard<Color>, coords: Iterable<HexCoord>, skip: HexCoord[] = []): IHexBoard<Color> => {
  let b = board;
  for (const c of coords) if (!skip.some(s => s.q === c.q && s.r === c.r)) b = b.with(c, 'gray');
  return b;
};
const turn = (rules: HexaLinesRules, state: LinesState, pieceIndex: number, anchor: HexCoord) => {
  const applied = rules.apply(state, { pieceIndex, anchor });
  return rules.resolve(applied);
};

describe('Hexa Lines', () => {
  it('should_start_with_61_empty_cells_and_three_pieces_when_game_begins', () => {
    // Arrange
    const rules = new HexaLinesRules(42);

    // Act
    const state = rules.initialState();

    // Assert
    expect([...state.board.shape.coords()]).toHaveLength(61);
    expect(state.tray.filter(p => p !== null)).toHaveLength(3);
    expect(state.outcome).toBe('playing');
  });

  it('should_reject_move_when_piece_overlaps_a_filled_cell', () => {
    // Arrange
    const rules = new HexaLinesRules(1);
    const start = rules.initialState();
    const state = { ...start, board: start.board.with({ q: 1, r: 0 }, 'gray'), tray: [piece('duo-e'), null, null] };

    // Act
    const reason = rules.validate(state, { pieceIndex: 0, anchor: { q: 0, r: 0 } });

    // Assert
    expect(reason).toBe('move.pieceDoesNotFit');
  });

  it('should_reject_move_when_piece_would_leave_the_board', () => {
    // Arrange
    const rules = new HexaLinesRules(1);
    const state = { ...rules.initialState(), tray: [piece('quad-line-e'), null, null] };

    // Act
    const reason = rules.validate(state, { pieceIndex: 0, anchor: { q: 2, r: 0 } });

    // Assert
    expect(reason).toBe('move.pieceDoesNotFit');
  });

  it('should_reject_move_when_tray_slot_is_already_used', () => {
    // Arrange
    const rules = new HexaLinesRules(1);
    const state = { ...rules.initialState(), tray: [null, piece('mono'), null] };

    // Act
    const reason = rules.validate(state, { pieceIndex: 0, anchor: { q: 0, r: 0 } });

    // Assert
    expect(reason).toBe('move.noPiece');
  });

  it('should_clear_three_lines_when_piece_completes_all_axes', () => {
    // Arrange: the three lines through the centre are full except the centre itself
    const rules = new HexaLinesRules(1);
    const start = rules.initialState();
    const origin = { q: 0, r: 0 };
    const axes = [...lineOf(start.board, 'q', 0), ...lineOf(start.board, 'r', 0), ...lineOf(start.board, 's', 0)];
    const state = { ...start, board: fill(start.board, axes, [origin]), tray: [piece('mono'), null, null] };

    // Act
    const { state: after, events } = turn(rules, state, 0, origin);

    // Assert: 9 + 9 + 9 cells share the centre → 25 unique cells, counted once
    expect(events).toEqual([{ type: 'LineCleared', lines: 3, cells: 25 }]);
    expect([...after.board.shape.coords()].every(c => after.board.isEmpty(c))).toBe(true);
    expect(after.streak).toBe(1);
  });

  it('should_score_344_when_two_lines_clear_on_third_streak_turn', () => {
    // Arrange
    const scoring = new LineClearScoring();
    const next = { lastPlaced: 4, streak: 3 } as LinesState;

    // Act
    const points = scoring.score(next, next, [{ type: 'LineCleared', lines: 2, cells: 15 }]);

    // Assert
    expect(points).toBe(344);
  });

  it('should_reset_streak_and_score_only_placed_cells_when_no_line_is_completed', () => {
    // Arrange
    const rules = new HexaLinesRules(1);
    const state = { ...rules.initialState(), streak: 4, tray: [piece('tri-line-e'), piece('mono'), null] };

    // Act
    const { state: after, events } = turn(rules, state, 0, { q: -1, r: 0 });

    // Assert
    expect(events).toHaveLength(0);
    expect(after.streak).toBe(0);
    expect(new LineClearScoring().score(state, after, events)).toBe(3);
  });

  it('should_refill_the_tray_when_the_last_piece_is_used', () => {
    // Arrange
    const rules = new HexaLinesRules(5);
    const state = { ...rules.initialState(), tray: [null, null, piece('mono')] };

    // Act
    const after = rules.apply(state, { pieceIndex: 2, anchor: { q: 0, r: 0 } });

    // Assert
    expect(after.tray.filter(p => p !== null)).toHaveLength(3);
    expect(after.rngState).not.toBe(state.rngState);
  });

  it('should_end_in_defeat_when_no_tray_piece_fits', () => {
    // Arrange: only isolated empty cells remain and the tray holds two-cell pieces
    const rules = new HexaLinesRules(1);
    const start = rules.initialState();
    const holes = [{ q: 0, r: 0 }, { q: 2, r: 0 }, { q: -2, r: 2 }];
    const state = { ...start, board: fill(start.board, start.board.shape.coords(), holes), tray: [piece('duo-e'), piece('duo-se'), null] };

    // Act
    const outcome = rules.outcome(state);

    // Assert
    expect(outcome).toBe('defeat');
  });

  it('should_keep_playing_when_one_tray_piece_still_fits', () => {
    // Arrange
    const rules = new HexaLinesRules(1);
    const start = rules.initialState();
    const holes = [{ q: 0, r: 0 }, { q: 2, r: 0 }];
    const state = { ...start, board: fill(start.board, start.board.shape.coords(), holes), tray: [piece('duo-e'), piece('mono'), null] };

    // Act
    const outcome = rules.outcome(state);

    // Assert
    expect(outcome).toBe('playing');
  });

  it('should_deal_the_same_trays_when_seed_is_the_same', () => {
    // Arrange
    const factory = new HexaLinesFactory();
    const ctx = { seed: 99, clock: { now: () => 0 } };

    // Act
    const a = factory.createEngine(ctx).state.tray;
    const b = factory.createEngine(ctx).state.tray;

    // Assert
    expect(a).toEqual(b);
  });

  it('should_add_turn_points_to_score_when_played_through_the_engine', () => {
    // Arrange
    const engine = new HexaLinesFactory().createEngine({ seed: 3, clock: { now: () => 0 } });
    const index = engine.state.tray.findIndex(p => p !== null);
    const size = engine.state.tray[index]!.cells.length;

    // Act
    const result = engine.play({ pieceIndex: index, anchor: { q: -2, r: 0 } });

    // Assert
    expect(result.ok).toBe(true);
    expect(engine.state.score).toBe(size);
    expect(engine.capabilities().undo).toBeUndefined();
  });

  it('should_only_offer_connected_pieces_of_one_to_five_cells_when_catalog_is_read', () => {
    // Arrange
    const connected = (cells: readonly HexCoord[]) => {
      const seen = new Set(['0,0']);
      const queue: HexCoord[] = [cells[0]!];
      while (queue.length > 0) {
        const cur = queue.pop()!;
        for (const n of HexGeometry.neighbors(cur)) {
          const key = `${n.q},${n.r}`;
          if (!seen.has(key) && cells.some(c => c.q === n.q && c.r === n.r)) {
            seen.add(key);
            queue.push(n);
          }
        }
      }
      return seen.size === cells.length;
    };

    // Act / Assert
    for (const shape of SHAPES) {
      expect(shape.cells.length >= 1 && shape.cells.length <= 5).toBe(true);
      expect(shape.cells[0]).toEqual({ q: 0, r: 0 });
      expect(connected(shape.cells)).toBe(true);
    }
  });
});
