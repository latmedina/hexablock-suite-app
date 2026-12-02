import type { LevelDefinition, VariantContext } from '../../../../src/domain/IVariantFactory';
import { GameEngine } from '../../../../src/domain/engine/GameEngine';
import type { GameEvent } from '../../../../src/domain/engine/GameEvent';
import { NoHistory } from '../../../../src/domain/history/histories';
import type { IPieceSource } from '../../../../src/domain/pieces/IPieceSource';
import { SeededRandom } from '../../../../src/domain/random/SeededRandom';
import {
  appendRun,
  createColorStack,
  HexaSortFactory,
  HexaSortRules,
  SortScoring,
  splitTopRun,
  StackTraySource,
  topRunLength,
  type Color,
  type ColorStack,
  type HexaSortSpec,
  type HexaSortState,
  type InitialStackSpec,
} from '../../../../src/domain/variants/hexa-sort';

const repeat = (color: Color, count: number): ColorStack =>
  createColorStack(Array.from({ length: count }, () => color));

const dummyClock = { now: () => 0 };

class ScriptedStackSource implements IPieceSource<ColorStack> {
  private readonly queue: ColorStack[];

  constructor(stacks: readonly ColorStack[]) {
    this.queue = [...stacks];
  }

  next(): ColorStack {
    const stack = this.queue.shift();
    if (stack === undefined) {
      throw new Error('ScriptedStackSource exhausted.');
    }
    return stack;
  }

  peek(count: number): readonly ColorStack[] {
    return this.queue.slice(0, Math.max(0, count));
  }

  hasNext(): boolean {
    return this.queue.length > 0;
  }
}

function createScriptedEngine(
  spec: Partial<HexaSortSpec>,
  scriptedStacks: readonly ColorStack[],
) {
  return new GameEngine(
    new HexaSortRules({
      spec,
      stackSource: new ScriptedStackSource(scriptedStacks),
    }),
    new SortScoring(),
    new NoHistory<HexaSortState>(),
  );
}

describe('Hexa Sort variant (GAME-03 / #49)', () => {
  it('should_create_19_cell_board_and_no_undo_when_factory_creates_default_engine', () => {
    // Arrange
    const factory = new HexaSortFactory();
    const context: VariantContext = { seed: 42, clock: dummyClock };

    // Act
    const engine = factory.createEngine(context);
    const coords = [...engine.state.board.shape.coords()];

    // Assert
    expect(factory.gameId).toBe('hexa-sort');
    expect(coords).toHaveLength(19);
    expect(engine.capabilities().undo).toBeUndefined();
    expect(engine.capabilities().redo).toBeUndefined();
    expect(engine.state.offered.length).toBeGreaterThanOrEqual(2);
    expect(engine.state.offered.length).toBeLessThanOrEqual(6);
    expect(engine.outcome).toBe('playing');
  });

  it('should_unlock_next_level_and_keep_best_score_when_recording_sort_progress', () => {
    // Arrange
    const factory = new HexaSortFactory();

    // Act
    const first = factory.progress.record(undefined, {
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      score: 400,
    });
    const retryLower = factory.progress.record(first, {
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      score: 250,
    });

    // Assert
    expect(retryLower.score).toBe(400);
    expect(factory.progress.isUnlocked('sort-01', [])).toBe(true);
    expect(factory.progress.isUnlocked('sort-02', [])).toBe(false);
    expect(factory.progress.isUnlocked('sort-02', [retryLower])).toBe(true);
    expect(factory.progress.isUnlocked('sort-03', [retryLower])).toBe(false);
  });

  it('should_reject_move_and_keep_state_and_rng_unchanged_when_cell_is_occupied_or_outside_board', () => {
    // Arrange
    const engine = createScriptedEngine(
      {
        radius: 2,
        colors: ['red', 'blue'],
        goals: 2,
        seed: 101,
        initialStacks: [{ at: { q: 0, r: 0 }, tiles: ['red', 'red'] }],
      },
      [createColorStack(['blue', 'blue'])],
    );
    const before = engine.state;

    // Act
    const onOccupied = engine.play({ at: { q: 0, r: 0 } });
    const outside = engine.play({ at: { q: 5, r: 0 } });

    // Assert
    expect(onOccupied).toEqual({ ok: false, reason: 'move.cellOccupied' });
    expect(outside).toEqual({ ok: false, reason: 'move.outsideBoard' });
    expect(engine.state).toBe(before);
    expect(engine.state.rngState).toBe(before.rngState);
  });

  it('should_transfer_top_run_to_neighbour_holding_more_matching_tiles_when_placed', () => {
    // Arrange
    const engine = createScriptedEngine(
      {
        radius: 2,
        colors: ['red', 'blue'],
        goals: 2,
        initialStacks: [{ at: { q: 1, r: 0 }, tiles: repeat('red', 4) }],
      },
      [createColorStack(['blue', 'red', 'red']), createColorStack(['blue', 'blue'])],
    );

    // Act
    const result = engine.play({ at: { q: 0, r: 0 } });

    // Assert
    expect(result.ok).toBe(true);
    expect(engine.state.board.get({ q: 0, r: 0 })).toEqual(['blue']);
    expect(engine.state.board.get({ q: 1, r: 0 })).toEqual(repeat('red', 6));
  });

  it('should_transfer_top_run_into_placed_cell_when_top_run_lengths_tie', () => {
    // Arrange
    const engine = createScriptedEngine(
      {
        radius: 2,
        colors: ['red', 'blue'],
        goals: 2,
        initialStacks: [
          { at: { q: 1, r: 0 }, tiles: ['blue', 'red', 'red'] },
        ],
      },
      [createColorStack(['red', 'red']), createColorStack(['blue', 'blue'])],
    );

    // Act
    const result = engine.play({ at: { q: 0, r: 0 } });

    // Assert
    expect(result.ok).toBe(true);
    expect(engine.state.board.get({ q: 0, r: 0 })).toEqual(repeat('red', 4));
    expect(engine.state.board.get({ q: 1, r: 0 })).toEqual(['blue']);
  });

  it('should_visit_neighbours_in_e_ne_nw_w_sw_se_order_when_multiple_neighbours_match', () => {
    // Arrange: placed (0,0) has [blue, blue, red, red].
    // E (1,0) has 3 red (> 2), NE (1,-1) has 3 blue (> 2), W (-1,0) has 4 blue (> 2).
    // Visiting E first moves red -> E uncovering blue on (0,0), then NE is visited before W.
    const engine = createScriptedEngine(
      {
        radius: 2,
        colors: ['red', 'blue', 'green'],
        goals: 3,
        initialStacks: [
          { at: { q: 1, r: 0 }, tiles: repeat('red', 3) }, // E
          { at: { q: 1, r: -1 }, tiles: repeat('blue', 3) }, // NE
          { at: { q: -1, r: 0 }, tiles: repeat('blue', 4) }, // W
        ],
      },
      [
        createColorStack(['blue', 'blue', 'red', 'red']),
        createColorStack(['green', 'green']),
      ],
    );

    // Act
    const result = engine.play({ at: { q: 0, r: 0 } });

    // Assert
    expect(result.ok).toBe(true);
    expect(engine.state.board.isEmpty({ q: 0, r: 0 })).toBe(true);
    expect(engine.state.board.get({ q: 1, r: 0 })).toEqual(repeat('red', 5));
    expect(engine.state.board.get({ q: 1, r: -1 })).toEqual(repeat('blue', 5));
    expect(engine.state.board.get({ q: -1, r: 0 })).toEqual(repeat('blue', 4));
  });

  it('should_remove_entire_top_run_and_increment_goal_when_run_reaches_ten_or_more', () => {
    // Arrange
    const engine = createScriptedEngine(
      {
        radius: 2,
        colors: ['red', 'blue', 'green'],
        goals: 2,
        initialStacks: [
          {
            at: { q: 1, r: 0 },
            tiles: ['blue', 'blue', ...repeat('red', 6)],
          },
        ],
      },
      [repeat('red', 6), createColorStack(['green', 'green'])],
    );

    // Act
    const result = engine.play({ at: { q: 0, r: 0 } });

    // Assert
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(engine.state.goals).toBe(1);
    expect(engine.state.board.get({ q: 0, r: 0 })).toBeUndefined();
    expect(engine.state.board.get({ q: 1, r: 0 })).toEqual(['blue', 'blue']);
    expect(result.points).toBe(120); // 12 tiles * 10 * depth 1
    expect(engine.state.score).toBe(120);
    expect(result.events).toContainEqual({
      type: 'StackCleared',
      color: 'red',
      size: 12,
    });
  });

  it('should_resolve_chained_cascade_and_multiply_score_by_depth_when_clear_uncovers_matching_colour', () => {
    // Arrange
    const observed: GameEvent[] = [];
    const engine = createScriptedEngine(
      {
        radius: 2,
        colors: ['red', 'blue', 'green'],
        goals: 2,
        initialStacks: [
          { at: { q: 1, r: 0 }, tiles: repeat('red', 4) },
          { at: { q: 0, r: 1 }, tiles: repeat('blue', 5) },
        ],
      },
      [
        createColorStack([...repeat('blue', 6), ...repeat('red', 6)]),
        createColorStack(['green', 'green']),
      ],
    );
    engine.subscribe({ onEvent: (e) => observed.push(e) });

    // Act
    const result = engine.play({ at: { q: 0, r: 0 } });

    // Assert
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(engine.state.goals).toBe(2);
    expect(engine.outcome).toBe('victory');
    expect(engine.state.board.isEmpty({ q: 0, r: 0 })).toBe(true);
    expect(engine.state.board.isEmpty({ q: 1, r: 0 })).toBe(true);
    expect(engine.state.board.isEmpty({ q: 0, r: 1 })).toBe(true);
    // 1st clear: 10 red * 10 * 1 = 100; 2nd clear: 11 blue * 10 * 2 = 220 => 320
    expect(result.points).toBe(320);
    expect(engine.state.score).toBe(320);
    expect(observed).toContainEqual({ type: 'Victory' });
  });

  it('should_terminate_deterministically_with_stable_board_when_running_dense_seeded_game', () => {
    // Arrange
    const runGame = (seed: number) => {
      const factory = new HexaSortFactory();
      const engine = factory.createEngine({ seed, clock: dummyClock });
      const coords = [...engine.state.board.shape.coords()];
      for (let turn = 0; turn < 25 && engine.outcome === 'playing'; turn += 1) {
        const empty = coords.find((c) => engine.state.board.isEmpty(c));
        if (empty === undefined) break;
        engine.play({ at: empty });
      }
      return engine.state;
    };

    // Act
    const first = runGame(2026);
    const second = runGame(2026);

    // Assert
    const snapshot = (state: HexaSortState) =>
      [...state.board.shape.coords()].map(
        (c) => state.board.get(c) ?? null,
      );
    expect(snapshot(first)).toEqual(snapshot(second));
    expect(first.score).toBe(second.score);
    expect(first.goals).toBe(second.goals);

    for (const coord of first.board.shape.coords()) {
      const stack = first.board.get(coord);
      if (stack !== undefined) {
        expect(topRunLength(stack)).toBeLessThan(10);
      }
    }
  });

  it('should_report_defeat_when_board_becomes_full_without_reaching_goals', () => {
    // Arrange: radius-1 hexagon (7 cells), 6 pre-filled with hex 3-coloring so no neighbours match.
    const palette: readonly Color[] = ['red', 'blue', 'green'];
    const colorAt = (q: number, r: number): Color =>
      palette[(((q - r) % 3) + 3) % 3]!;
    const coords = [
      { q: -1, r: 0 },
      { q: -1, r: 1 },
      { q: 0, r: -1 },
      { q: 0, r: 0 },
      { q: 0, r: 1 },
      { q: 1, r: -1 },
    ];
    const lastEmpty = { q: 1, r: 0 };
    const initialStacks: InitialStackSpec[] = coords.map((at) => ({
      at,
      tiles: [colorAt(at.q, at.r)],
    }));

    const engine = createScriptedEngine(
      {
        radius: 1,
        colors: ['red', 'blue', 'green', 'yellow'],
        goals: 2,
        initialStacks,
      },
      [createColorStack(['yellow', 'yellow']), createColorStack(['yellow', 'yellow'])],
    );

    // Act
    const result = engine.play({ at: lastEmpty });

    // Assert
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(engine.outcome).toBe('defeat');
    expect(result.events).toContainEqual({ type: 'GameOver' });
  });

  it('should_continue_playing_when_last_empty_cell_clears_and_frees_space', () => {
    // Arrange
    const nonGreen: readonly Color[] = ['red', 'blue', 'purple'];
    const colorAt = (q: number, r: number): Color =>
      nonGreen[(((q - r) % 3) + 3) % 3]!;
    const center = { q: 0, r: 0 };
    const lastEmpty = { q: 1, r: 0 };
    const ringOthers = [
      { q: -1, r: 0 },
      { q: -1, r: 1 },
      { q: 0, r: -1 },
      { q: 0, r: 1 },
      { q: 1, r: -1 },
    ];
    const initialStacks: InitialStackSpec[] = [
      { at: center, tiles: repeat('green', 6) },
      ...ringOthers.map((at) => ({ at, tiles: [colorAt(at.q, at.r)] })),
    ];

    const engine = createScriptedEngine(
      {
        radius: 1,
        colors: ['green', 'red', 'blue', 'purple'],
        goals: 2,
        initialStacks,
      },
      [repeat('green', 4), createColorStack(['red', 'red'])],
    );

    // Act
    const result = engine.play({ at: lastEmpty });

    // Assert
    expect(result.ok).toBe(true);
    expect(engine.state.goals).toBe(1);
    expect(engine.state.board.isEmpty(center)).toBe(true);
    expect(engine.state.board.isEmpty(lastEmpty)).toBe(true);
    expect(engine.outcome).toBe('playing');
  });

  it('should_draw_reproducible_stacks_of_2_to_6_tiles_and_1_to_3_colours_when_using_stack_tray_source', () => {
    // Arrange
    const colors = ['red', 'blue', 'green', 'yellow'];
    const sourceA = new StackTraySource(colors, new SeededRandom(1101));
    const sourceB = new StackTraySource(colors, new SeededRandom(1101));

    // Act
    const batchA = Array.from({ length: 20 }, () => sourceA.next());
    const batchB = Array.from({ length: 20 }, () => sourceB.next());

    // Assert
    expect(batchA).toEqual(batchB);
    for (const stack of batchA) {
      expect(stack.length).toBeGreaterThanOrEqual(2);
      expect(stack.length).toBeLessThanOrEqual(6);
      const distinct = new Set(stack);
      expect(distinct.size).toBeGreaterThanOrEqual(1);
      expect(distinct.size).toBeLessThanOrEqual(3);
    }
  });

  it('should_load_level_spec_with_blocked_cells_and_reject_mismatched_game_id_when_using_factory', () => {
    // Arrange
    const factory = new HexaSortFactory();
    const validLevel: LevelDefinition<HexaSortSpec> = {
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      order: 1,
      version: 1,
      spec: {
        radius: 2,
        colors: ['red', 'blue'],
        goals: 2,
        seed: 1101,
        blocked: [{ q: 0, r: 0 }],
        initialStacks: [{ at: { q: 1, r: 0 }, tiles: ['red', 'red'] }],
      },
    };
    const wrongGameLevel: LevelDefinition<unknown> = {
      gameId: 'hexa-fit',
      levelId: 'fit-01',
      order: 1,
      version: 1,
      spec: {},
    };

    // Act
    const engine = factory.createEngine({
      seed: 1,
      level: validLevel,
      clock: dummyClock,
    });
    const badLoad = () =>
      factory.createEngine({ seed: 1, level: wrongGameLevel, clock: dummyClock });

    // Assert
    expect([...engine.state.board.shape.coords()]).toHaveLength(18);
    expect(engine.state.board.shape.contains({ q: 0, r: 0 })).toBe(false);
    expect(engine.state.board.get({ q: 1, r: 0 })).toEqual(['red', 'red']);
    expect(engine.state.targetGoals).toBe(2);
    expect(badLoad).toThrow(RangeError);
  });

  it('should_keep_previous_stack_immutable_when_splitting_or_appending_runs', () => {
    // Arrange
    const original = createColorStack(['blue', 'red', 'red']);

    // Act
    const split = splitTopRun(original);
    const grown = appendRun(original, createColorStack(['red']));

    // Assert
    expect(original).toEqual(['blue', 'red', 'red']);
    expect(split.color).toBe('red');
    expect(split.run).toEqual(['red', 'red']);
    expect(split.remaining).toEqual(['blue']);
    expect(grown).toEqual(['blue', 'red', 'red', 'red']);
  });
});
