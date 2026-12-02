import { HexagonShape, HexBoard, type IHexBoard } from '../../../src/domain/board';
import type { HexCoord } from '../../../src/domain/geometry/HexCoord';
import {
  DIRECTIONS,
  HexaMergeFactory,
  HexaMergeRules,
  MergeScoring,
  SlideMerge,
  Tile,
  type MergeState,
} from '../../../src/domain/variants/hexa-merge';

const empty = () => new HexBoard<Tile>(new HexagonShape(2));
const put = (board: IHexBoard<Tile>, cells: [number, number, number][]) =>
  cells.reduce((b, [q, r, v]) => b.with({ q, r }, new Tile(v)), board);
const valueAt = (board: IHexBoard<Tile>, q: number, r: number) => board.get({ q, r })?.value;
const tiles = (board: IHexBoard<Tile>) => [...board.shape.coords()].filter(c => !board.isEmpty(c)).length;
const ctx = (seed: number) => ({ seed, clock: { now: () => 0 } });

describe('Hexa Merge', () => {
  it('should_merge_each_tile_only_once_when_three_tiles_slide_east', () => {
    // Arrange: 2 2 4 on the r = 0 row
    const board = put(empty(), [[-2, 0, 2], [-1, 0, 2], [0, 0, 4]]);

    // Act
    const { board: after, merged } = new SlideMerge<Tile>().slide(board, 'E');

    // Assert: 4 4 at the east edge, never 8
    expect(valueAt(after, 2, 0)).toBe(4);
    expect(valueAt(after, 1, 0)).toBe(4);
    expect(tiles(after)).toBe(2);
    expect(merged.map(t => t.value)).toEqual([4]);
  });

  it('should_make_two_pairs_when_four_equal_tiles_slide_west', () => {
    // Arrange
    const board = put(empty(), [[-1, 0, 2], [0, 0, 2], [1, 0, 2], [2, 0, 2]]);

    // Act
    const { board: after } = new SlideMerge<Tile>().slide(board, 'W');

    // Assert
    expect(valueAt(after, -2, 0)).toBe(4);
    expect(valueAt(after, -1, 0)).toBe(4);
    expect(tiles(after)).toBe(2);
  });

  it('should_reach_the_edge_in_every_direction_when_a_single_tile_slides', () => {
    // Arrange
    const edge: Record<string, HexCoord> = {
      E: { q: 2, r: 0 }, NE: { q: 2, r: -2 }, NW: { q: 0, r: -2 }, W: { q: -2, r: 0 }, SW: { q: -2, r: 2 }, SE: { q: 0, r: 2 },
    };

    for (const d of DIRECTIONS) {
      // Act
      const { board, moved } = new SlideMerge<Tile>().slide(put(empty(), [[0, 0, 8]]), d);

      // Assert
      expect(moved).toBe(true);
      expect(board.get(edge[d]!)?.value).toBe(8);
    }
  });

  it('should_reject_move_when_slide_changes_nothing', () => {
    // Arrange
    const rules = new HexaMergeRules(1);
    const state = { ...rules.initialState(), board: put(empty(), [[2, 0, 2]]) };

    // Act
    const reason = rules.validate(state, { direction: 'E' });

    // Assert
    expect(reason).toBe('move.noChange');
  });

  it('should_spawn_exactly_one_two_or_four_when_move_is_valid', () => {
    // Arrange
    const rules = new HexaMergeRules(11);
    const state = { ...rules.initialState(), board: put(empty(), [[0, 0, 2]]) };

    // Act
    const applied = rules.apply(state, { direction: 'E' });
    const { state: resolved } = rules.resolve(applied);

    // Assert
    expect(tiles(applied.board)).toBe(1);
    expect(tiles(resolved.board)).toBe(2);
    const spawned = [...resolved.board.shape.coords()].find(c => !(c.q === 2 && c.r === 0) && !resolved.board.isEmpty(c))!;
    expect([2, 4].includes(resolved.board.get(spawned)!.value)).toBe(true);
    expect(resolved.rngState).not.toBe(state.rngState);
  });

  it('should_keep_board_and_generator_untouched_when_move_is_rejected', () => {
    // Arrange
    const engine = new HexaMergeFactory().createEngine(ctx(11));
    const blocked = DIRECTIONS.find(d => new HexaMergeRules(0).validate(engine.state, { direction: d }) !== null);
    const before = engine.state;

    // Act
    const result = blocked === undefined ? { ok: false } : engine.play({ direction: blocked });

    // Assert
    expect(result.ok).toBe(false);
    expect(engine.state).toBe(before);
  });

  it('should_produce_the_same_game_when_seed_and_moves_are_the_same', () => {
    // Arrange
    const a = new HexaMergeFactory().createEngine(ctx(2026));
    const b = new HexaMergeFactory().createEngine(ctx(2026));
    const moves = ['E', 'SW', 'NW', 'W', 'SE', 'NE', 'E', 'W'] as const;

    // Act
    for (const d of moves) {
      a.play({ direction: d });
      b.play({ direction: d });
    }

    // Assert
    const snap = (s: MergeState) => [...s.board.shape.coords()].map(c => s.board.get(c)?.value ?? 0);
    expect(snap(a.state)).toEqual(snap(b.state));
    expect(a.state.score).toBe(b.state.score);
  });

  it('should_restore_board_score_and_generator_when_last_move_is_undone', () => {
    // Arrange
    const engine = new HexaMergeFactory().createEngine(ctx(5));
    const start = engine.state;
    DIRECTIONS.some(d => engine.play({ direction: d }).ok);
    const { undo, redo } = engine.capabilities();

    // Act
    undo?.undo();

    // Assert
    expect(engine.state).toBe(start);
    expect(engine.state.rngState).toBe(start.rngState);
    expect(undo?.canUndo()).toBe(false);
    expect(redo).toBeUndefined();
  });

  it('should_announce_target_once_and_keep_playing_when_target_tile_appears', () => {
    // Arrange: target 4, and a 2-2 pair ready to merge
    const rules = new HexaMergeRules(1, 4);
    const state = { ...rules.initialState(), board: put(empty(), [[-1, 0, 2], [0, 0, 2]]) };

    // Act
    const first = rules.resolve(rules.apply(state, { direction: 'E' }));
    const again = rules.resolve(rules.apply({ ...first.state, board: put(empty(), [[-1, 0, 2], [0, 0, 2]]) }, { direction: 'E' }));

    // Assert
    expect(first.events).toContainEqual({ type: 'TargetReached', value: 4 });
    expect(again.events.some(e => e.type === 'TargetReached')).toBe(false);
    expect(rules.outcome(first.state)).toBe('playing');
  });

  it('should_end_in_defeat_when_board_is_full_and_no_neighbours_match', () => {
    // Arrange: three values by (q - r) mod 3, so every pair of neighbours differs
    const rules = new HexaMergeRules(1);
    let board = empty();
    for (const c of board.shape.coords()) board = board.with(c, new Tile([2, 4, 8][(((c.q - c.r) % 3) + 3) % 3]!));

    // Act
    const outcome = rules.outcome({ ...rules.initialState(), board });

    // Assert
    expect(outcome).toBe('defeat');
  });

  it('should_score_the_sum_of_merged_values_when_two_merges_happen', () => {
    // Arrange
    const scoring = new MergeScoring();
    const s = {} as MergeState;

    // Act
    const points = scoring.score(s, s, [{ type: 'TileMerged', value: 8 }, { type: 'TileMerged', value: 4 }]);

    // Assert
    expect(points).toBe(12);
  });

  it('should_refuse_a_tile_when_value_is_not_a_power_of_two', () => {
    // Arrange
    let caught = false;

    // Act
    try {
      new Tile(6);
    } catch {
      caught = true;
    }

    // Assert
    expect(caught).toBe(true);
  });
});
