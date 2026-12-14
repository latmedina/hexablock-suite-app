import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LevelDefinition } from '../../../../src/domain/IVariantFactory';
import type { HexCoord } from '../../../../src/domain/geometry/HexCoord';
import {
  HexaSortFactory,
  SortLevelBuilder,
  type HexaSortSpec,
} from '../../../../src/domain/variants/hexa-sort';

const LEVELS_DIR = join(__dirname, '../../../../assets/levels/hexa-sort');
const LEVEL_IDS = [
  'sort-01',
  'sort-02',
  'sort-03',
  'sort-04',
  'sort-05',
  'sort-06',
  'sort-07',
  'sort-08',
  'sort-09',
  'sort-10',
] as const;

const dummyClock = { now: () => 0 };

function loadLevelJson(levelId: string): LevelDefinition<HexaSortSpec> {
  const raw = readFileSync(join(LEVELS_DIR, `${levelId}.json`), 'utf8');
  return JSON.parse(raw) as LevelDefinition<HexaSortSpec>;
}

function replayAndAssertVictory(
  levelId: string,
  moves: readonly HexCoord[],
): void {
  // Arrange
  const level = loadLevelJson(levelId);
  const builder = new SortLevelBuilder();
  const factory = new HexaSortFactory();
  const spec = builder.build(level);
  const engine = factory.createEngine({
    seed: spec.seed,
    level,
    clock: dummyClock,
  });

  // Act
  for (const at of moves) {
    const result = engine.play({ at });
    expect(result.ok).toBe(true);
  }

  // Assert
  expect(engine.outcome).toBe('victory');
  expect(engine.state.goals).toBeGreaterThanOrEqual(spec.goals);
  expect(engine.state.score).toBeGreaterThan(0);
}

describe('SortLevelBuilder and 10 Hexa Sort levels (LEVEL-02 / #50)', () => {
  it('should_build_initial_state_with_blocked_cells_and_initial_stacks_when_level_is_valid', () => {
    // Arrange
    const builder = new SortLevelBuilder();
    const level = loadLevelJson('sort-04');

    // Act
    const state = builder.buildInitialState(level);

    // Assert
    expect([...state.board.shape.coords()]).toHaveLength(18);
    expect(state.board.shape.contains({ q: 0, r: 0 })).toBe(false);
    expect(state.board.get({ q: 1, r: 0 })).toEqual([
      'blue',
      'red',
      'red',
      'red',
      'red',
    ]);
    expect(state.targetGoals).toBe(5);
    expect(state.goals).toBe(0);
    expect(state.outcome).toBe('playing');
    expect(state.offered.length).toBeGreaterThanOrEqual(2);
  });

  it('should_follow_progressive_difficulty_and_valid_schema_when_loading_all_10_sort_levels', () => {
    // Arrange
    const builder = new SortLevelBuilder();

    // Act
    const levels = LEVEL_IDS.map((id) => loadLevelJson(id));
    const specs = levels.map((level) => builder.build(level));

    // Assert
    expect(levels).toHaveLength(10);
    levels.forEach((level, idx) => {
      expect(level.gameId).toBe('hexa-sort');
      expect(level.levelId).toBe(LEVEL_IDS[idx]);
      expect(level.order).toBe(idx + 1);
      expect(level.version).toBeGreaterThanOrEqual(1);
    });

    for (let i = 1; i < specs.length; i += 1) {
      const prev = specs[i - 1]!;
      const curr = specs[i]!;
      expect(curr.colors.length).toBeGreaterThanOrEqual(prev.colors.length);
      expect(curr.blocked.length).toBeGreaterThanOrEqual(prev.blocked.length);
      expect(curr.goals).toBeGreaterThanOrEqual(prev.goals);
    }

    expect(specs[0]!.colors.length).toBe(2);
    expect(specs[0]!.blocked.length).toBe(0);
    expect(specs[0]!.goals).toBe(3);
    expect(specs[9]!.colors.length).toBe(6);
    expect(specs[9]!.blocked.length).toBe(4);
    expect(specs[9]!.goals).toBe(10);
  });

  it('should_reject_level_when_initial_stack_overlaps_blocked_cell_or_uses_unknown_colour', () => {
    // Arrange
    const builder = new SortLevelBuilder();
    const overlapping: LevelDefinition<HexaSortSpec> = {
      gameId: 'hexa-sort',
      levelId: 'sort-bad-overlap',
      order: 1,
      version: 1,
      spec: {
        radius: 2,
        colors: ['red', 'blue'],
        goals: 1,
        seed: 1,
        blocked: [{ q: 0, r: 0 }],
        initialStacks: [{ at: { q: 0, r: 0 }, tiles: ['red', 'red'] }],
      },
    };
    const unknownColor: LevelDefinition<HexaSortSpec> = {
      gameId: 'hexa-sort',
      levelId: 'sort-bad-color',
      order: 1,
      version: 1,
      spec: {
        radius: 2,
        colors: ['red', 'blue'],
        goals: 1,
        seed: 1,
        blocked: [],
        initialStacks: [{ at: { q: 0, r: 0 }, tiles: ['green', 'green'] }],
      },
    };

    // Act & Assert
    expect(() => builder.build(overlapping)).toThrow(RangeError);
    expect(() => builder.build(unknownColor)).toThrow(RangeError);
  });

  it('should_reject_level_when_colors_duplicate_or_no_empty_cell_remains', () => {
    // Arrange
    const builder = new SortLevelBuilder();
    const duplicateColors: LevelDefinition<HexaSortSpec> = {
      gameId: 'hexa-sort',
      levelId: 'sort-bad-dup',
      order: 1,
      version: 1,
      spec: {
        radius: 1,
        colors: ['red', 'red'],
        goals: 1,
        seed: 1,
        blocked: [],
        initialStacks: [],
      },
    };
    const fullBoard: LevelDefinition<HexaSortSpec> = {
      gameId: 'hexa-sort',
      levelId: 'sort-bad-full',
      order: 1,
      version: 1,
      spec: {
        radius: 1,
        colors: ['red', 'blue'],
        goals: 1,
        seed: 1,
        blocked: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
          { q: 1, r: -1 },
          { q: 0, r: -1 },
          { q: -1, r: 0 },
          { q: -1, r: 1 },
        ],
        initialStacks: [{ at: { q: 0, r: 1 }, tiles: ['red', 'red'] }],
      },
    };

    // Act & Assert
    expect(() => builder.build(duplicateColors)).toThrow(RangeError);
    expect(() => builder.build(fullBoard)).toThrow(RangeError);
  });

  it('should_reject_level_when_initial_stack_reaches_clear_threshold_or_header_is_invalid', () => {
    // Arrange
    const builder = new SortLevelBuilder();
    const preCleared: LevelDefinition<HexaSortSpec> = {
      gameId: 'hexa-sort',
      levelId: 'sort-bad-run',
      order: 1,
      version: 1,
      spec: {
        radius: 2,
        colors: ['red', 'blue'],
        goals: 1,
        seed: 1,
        blocked: [],
        initialStacks: [
          {
            at: { q: 0, r: 0 },
            tiles: [
              'red',
              'red',
              'red',
              'red',
              'red',
              'red',
              'red',
              'red',
              'red',
              'red',
            ],
          },
        ],
      },
    };
    const invalidOrder: LevelDefinition<HexaSortSpec> = {
      ...loadLevelJson('sort-01'),
      order: 0,
    };

    // Act & Assert
    expect(() => builder.build(preCleared)).toThrow(RangeError);
    expect(() => builder.build(invalidOrder)).toThrow(RangeError);
  });

  it('should_reach_victory_with_fixed_seed_when_replaying_sort_01', () => {
    // Arrange & Act & Assert
    replayAndAssertVictory('sort-01', [
      { q: 0, r: 1 },
      { q: 0, r: 0 },
      { q: -1, r: 1 },
      { q: -2, r: 1 },
      { q: 0, r: 0 },
      { q: 0, r: 0 },
      { q: -2, r: 0 },
      { q: 0, r: 0 },
    ]);
  });

  it('should_reach_victory_with_fixed_seed_when_replaying_sort_02', () => {
    // Arrange & Act & Assert
    replayAndAssertVictory('sort-02', [
      { q: 0, r: 0 },
      { q: 0, r: 1 },
      { q: -1, r: 1 },
      { q: 0, r: 0 },
      { q: -1, r: 1 },
      { q: 0, r: 1 },
      { q: -1, r: 1 },
    ]);
  });

  it('should_reach_victory_with_fixed_seed_when_replaying_sort_03', () => {
    // Arrange & Act & Assert
    replayAndAssertVictory('sort-03', [
      { q: 0, r: -1 },
      { q: -2, r: 0 },
      { q: 0, r: -2 },
      { q: -2, r: 1 },
      { q: -2, r: 2 },
      { q: -1, r: 2 },
      { q: -1, r: 1 },
      { q: -1, r: 1 },
      { q: 0, r: 2 },
      { q: 0, r: 0 },
      { q: -1, r: 1 },
    ]);
  });

  it('should_reach_victory_with_fixed_seed_when_replaying_sort_04', () => {
    // Arrange & Act & Assert
    replayAndAssertVictory('sort-04', [
      { q: -2, r: 1 },
      { q: 1, r: 1 },
      { q: -1, r: -1 },
      { q: -1, r: 0 },
      { q: 1, r: -1 },
      { q: 1, r: 1 },
      { q: 0, r: 1 },
      { q: -1, r: 0 },
      { q: -2, r: 0 },
      { q: -2, r: 2 },
      { q: -2, r: 1 },
      { q: -1, r: -1 },
      { q: -1, r: 0 },
      { q: -2, r: 2 },
      { q: -1, r: -1 },
    ]);
  });

  it('should_reach_victory_with_fixed_seed_when_replaying_sort_05', () => {
    // Arrange & Act & Assert
    replayAndAssertVictory('sort-05', [
      { q: 2, r: -2 },
      { q: 0, r: -2 },
      { q: -2, r: 2 },
      { q: -2, r: 1 },
      { q: 2, r: -1 },
      { q: 1, r: 1 },
      { q: 0, r: 1 },
      { q: -2, r: 2 },
      { q: 0, r: 1 },
      { q: 1, r: -1 },
      { q: -2, r: 2 },
    ]);
  });

  it('should_reach_victory_with_fixed_seed_when_replaying_sort_06', () => {
    // Arrange & Act & Assert
    replayAndAssertVictory('sort-06', [
      { q: 1, r: -1 },
      { q: 1, r: -1 },
      { q: -2, r: 0 },
      { q: 0, r: 0 },
      { q: -2, r: 2 },
      { q: 0, r: 2 },
      { q: 0, r: 0 },
      { q: 0, r: -2 },
      { q: -1, r: 1 },
      { q: -1, r: -1 },
      { q: 0, r: -2 },
      { q: -2, r: 0 },
      { q: 0, r: -2 },
      { q: 2, r: -2 },
      { q: -2, r: 1 },
      { q: -2, r: 2 },
      { q: -1, r: 0 },
      { q: -2, r: 1 },
    ]);
  });

  it('should_reach_victory_with_fixed_seed_when_replaying_sort_07', () => {
    // Arrange & Act & Assert
    replayAndAssertVictory('sort-07', [
      { q: 2, r: 0 },
      { q: 2, r: -2 },
      { q: 0, r: 0 },
      { q: -1, r: -1 },
      { q: 1, r: 1 },
      { q: -2, r: 0 },
      { q: -2, r: 2 },
      { q: 1, r: 1 },
      { q: -1, r: 2 },
      { q: -1, r: 2 },
      { q: -2, r: 2 },
      { q: -1, r: -1 },
      { q: 2, r: -2 },
      { q: -2, r: 1 },
      { q: -1, r: -1 },
      { q: 1, r: 0 },
      { q: -2, r: 1 },
      { q: -2, r: 2 },
      { q: 0, r: 2 },
      { q: 0, r: 0 },
      { q: -1, r: 2 },
      { q: -1, r: 1 },
      { q: -1, r: -1 },
    ]);
  });

  it('should_reach_victory_with_fixed_seed_when_replaying_sort_08', () => {
    // Arrange & Act & Assert
    replayAndAssertVictory('sort-08', [
      { q: -1, r: 2 },
      { q: -2, r: 0 },
      { q: -2, r: 2 },
      { q: -2, r: 0 },
      { q: -1, r: -1 },
      { q: 0, r: -2 },
      { q: 2, r: -2 },
      { q: -1, r: 0 },
      { q: 0, r: -2 },
      { q: 1, r: -1 },
      { q: -1, r: -1 },
      { q: 1, r: -1 },
      { q: 2, r: 0 },
      { q: 1, r: -1 },
      { q: 0, r: -1 },
      { q: 1, r: 1 },
      { q: 2, r: -2 },
      { q: 1, r: -1 },
      { q: 2, r: 0 },
      { q: -1, r: -1 },
      { q: 0, r: -2 },
      { q: -2, r: 0 },
    ]);
  });

  it('should_reach_victory_with_fixed_seed_when_replaying_sort_09', () => {
    // Arrange & Act & Assert
    replayAndAssertVictory('sort-09', [
      { q: 1, r: 1 },
      { q: 0, r: 0 },
      { q: 2, r: -1 },
      { q: 0, r: 0 },
      { q: 0, r: 0 },
      { q: 1, r: -1 },
      { q: 0, r: 0 },
      { q: 0, r: -1 },
      { q: -1, r: -1 },
      { q: 1, r: 1 },
      { q: 0, r: 1 },
      { q: -2, r: 1 },
      { q: -2, r: 0 },
      { q: 2, r: -1 },
      { q: 2, r: 0 },
      { q: -2, r: 2 },
      { q: 1, r: -2 },
      { q: -1, r: 2 },
      { q: 2, r: -1 },
      { q: -2, r: 1 },
      { q: 1, r: -2 },
      { q: 2, r: 0 },
      { q: 1, r: -2 },
      { q: -1, r: 2 },
      { q: -1, r: 1 },
      { q: 1, r: 1 },
      { q: 1, r: -2 },
      { q: -2, r: 2 },
      { q: 2, r: -2 },
      { q: 2, r: 0 },
    ]);
  });

  it('should_reach_victory_with_fixed_seed_when_replaying_sort_10', () => {
    // Arrange & Act & Assert
    replayAndAssertVictory('sort-10', [
      { q: 1, r: 1 },
      { q: 0, r: -2 },
      { q: 1, r: -2 },
      { q: -1, r: 2 },
      { q: 2, r: 0 },
      { q: 2, r: -1 },
      { q: -2, r: 1 },
      { q: -1, r: -1 },
      { q: -2, r: 0 },
      { q: 2, r: 0 },
      { q: -2, r: 1 },
      { q: 1, r: 0 },
      { q: 1, r: 0 },
      { q: -1, r: -1 },
      { q: 1, r: 0 },
      { q: 0, r: -1 },
      { q: 1, r: -1 },
      { q: 2, r: -1 },
      { q: 0, r: -2 },
      { q: 1, r: -2 },
      { q: 0, r: -2 },
      { q: -1, r: -1 },
    ]);
  });
});
