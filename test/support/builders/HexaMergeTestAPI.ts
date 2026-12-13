import type { IHexBoard } from '../../../src/domain/board';
import type { GameEvent } from '../../../src/domain/engine/GameEvent';
import type { GameOutcome } from '../../../src/domain/engine/GameState';
import type { HexCoord, HexDirection } from '../../../src/domain/geometry/HexCoord';
import {
  DIRECTIONS,
  HexaMergeFactory,
  HexaMergeRules,
  MergeScoring,
  SlideMerge,
  Tile,
  type MergeState,
} from '../../../src/domain/variants/hexa-merge';

const countTiles = (board: IHexBoard<Tile>): number =>
  [...board.shape.coords()].filter(c => !board.isEmpty(c)).length;

/**
 * Layer 2 — Testing API (Fluent Builder) for Hexa Merge domain rules, SlideMerge, scoring, and factory.
 * Confines structural coupling (SlideMerge, rules, engine, undo, replay, and assertions).
 */
export class HexaMergeTestAPI {
  private readonly slider = new SlideMerge<Tile>();
  private readonly scoring = new MergeScoring();
  private readonly factory = new HexaMergeFactory();
  private rules = new HexaMergeRules(1);
  private board?: IHexBoard<Tile>;
  private slideResult?: { readonly board: IHexBoard<Tile>; readonly merged: readonly Tile[] };
  private allDirSlides: ReadonlyArray<{
    readonly direction: HexDirection;
    readonly moved: boolean;
    readonly edgeValue: number | undefined;
  }> = [];
  private validationReason: string | null = null;
  private spawnSnapshot?: {
    readonly appliedCount: number;
    readonly resolvedCount: number;
    readonly spawnedValue: number;
    readonly rngChanged: boolean;
  };
  private targetCheck?: {
    readonly firstEvents: readonly GameEvent[];
    readonly secondEvents: readonly GameEvent[];
    readonly outcome: GameOutcome;
  };
  private rejectedEngineState?: { readonly ok: boolean; readonly unchanged: boolean };
  private replayResult?: {
    readonly boardA: readonly number[];
    readonly boardB: readonly number[];
    readonly scoreA: number;
    readonly scoreB: number;
  };
  private undoResult?: {
    readonly stateRestored: boolean;
    readonly rngRestored: boolean;
    readonly canUndo: boolean;
    readonly hasRedo: boolean;
  };
  private evaluatedOutcome: GameOutcome = 'playing';
  private computedScore = 0;
  private lastError?: unknown;

  givenBoard(board: IHexBoard<Tile>): this {
    this.board = board;
    return this;
  }

  givenRules(seed = 1, target?: number): this {
    this.rules = new HexaMergeRules(seed, target);
    return this;
  }

  whenSliding(direction: HexDirection): this {
    const out = this.slider.slide(this.board!, direction);
    this.slideResult = { board: out.board, merged: out.merged };
    return this;
  }

  whenSlidingCenterTileInEveryDirection(boardFactory: () => IHexBoard<Tile>): this {
    const edge: Readonly<Record<HexDirection, HexCoord>> = {
      E: { q: 2, r: 0 },
      NE: { q: 2, r: -2 },
      NW: { q: 0, r: -2 },
      W: { q: -2, r: 0 },
      SW: { q: -2, r: 2 },
      SE: { q: 0, r: 2 },
    };
    this.allDirSlides = DIRECTIONS.map(direction => {
      const { board, moved } = this.slider.slide(boardFactory(), direction);
      return { direction, moved, edgeValue: board.get(edge[direction])?.value };
    });
    return this;
  }

  whenValidatingSlide(direction: HexDirection): this {
    const state: MergeState = { ...this.rules.initialState(), board: this.board! };
    this.validationReason = this.rules.validate(state, { direction });
    return this;
  }

  whenApplyingAndResolvingSpawn(direction: HexDirection): this {
    const state: MergeState = { ...this.rules.initialState(), board: this.board! };
    const applied = this.rules.apply(state, { direction });
    const { state: resolved } = this.rules.resolve(applied);
    const spawned = [...resolved.board.shape.coords()].find(
      c => !(c.q === 2 && c.r === 0) && !resolved.board.isEmpty(c),
    )!;
    this.spawnSnapshot = {
      appliedCount: countTiles(applied.board),
      resolvedCount: countTiles(resolved.board),
      spawnedValue: resolved.board.get(spawned)!.value,
      rngChanged: resolved.rngState !== state.rngState,
    };
    return this;
  }

  whenPlayingBlockedMoveThroughEngine(seed: number): this {
    const engine = this.factory.createEngine({ seed, clock: { now: () => 0 } });
    const blocked = DIRECTIONS.find(
      d => new HexaMergeRules(0).validate(engine.state, { direction: d }) !== null,
    );
    const before = engine.state;
    const result = blocked === undefined ? { ok: false } : engine.play({ direction: blocked });
    this.rejectedEngineState = { ok: result.ok, unchanged: engine.state === before };
    return this;
  }

  whenReplayingSeededGames(seed: number, moves: readonly HexDirection[]): this {
    const ctx = { seed, clock: { now: () => 0 } };
    const a = this.factory.createEngine(ctx);
    const b = this.factory.createEngine(ctx);
    for (const direction of moves) {
      a.play({ direction });
      b.play({ direction });
    }
    const snap = (s: MergeState) =>
      [...s.board.shape.coords()].map(c => s.board.get(c)?.value ?? 0);
    this.replayResult = {
      boardA: snap(a.state),
      boardB: snap(b.state),
      scoreA: a.state.score,
      scoreB: b.state.score,
    };
    return this;
  }

  whenPlayingAndUndoingLastMove(seed: number): this {
    const engine = this.factory.createEngine({ seed, clock: { now: () => 0 } });
    const start = engine.state;
    DIRECTIONS.some(direction => engine.play({ direction }).ok);
    const { undo, redo } = engine.capabilities();
    undo?.undo();
    this.undoResult = {
      stateRestored: engine.state === start,
      rngRestored: engine.state.rngState === start.rngState,
      canUndo: undo?.canUndo() ?? false,
      hasRedo: redo !== undefined,
    };
    return this;
  }

  whenReachingTargetTwice(pairBoardFactory: () => IHexBoard<Tile>): this {
    const initial: MergeState = {
      ...this.rules.initialState(),
      board: pairBoardFactory(),
    };
    const first = this.rules.resolve(this.rules.apply(initial, { direction: 'E' }));
    const again = this.rules.resolve(
      this.rules.apply({ ...first.state, board: pairBoardFactory() }, { direction: 'E' }),
    );
    this.targetCheck = {
      firstEvents: first.events,
      secondEvents: again.events,
      outcome: this.rules.outcome(first.state),
    };
    return this;
  }

  whenEvaluatingBoardOutcome(): this {
    const state: MergeState = { ...this.rules.initialState(), board: this.board! };
    this.evaluatedOutcome = this.rules.outcome(state);
    return this;
  }

  whenScoringMergeEvents(events: readonly GameEvent[]): this {
    const dummy = {} as MergeState;
    this.computedScore = this.scoring.score(dummy, dummy, events);
    return this;
  }

  whenCreatingTile(value: number): this {
    this.lastError = undefined;
    try {
      new Tile(value);
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  thenSlideBoardShouldHave(expected: {
    readonly cells: readonly [number, number, number][];
    readonly totalTiles: number;
    readonly mergedValues?: readonly number[];
  }): this {
    const after = this.slideResult!.board;
    for (const [q, r, value] of expected.cells) {
      expect(after.get({ q, r })?.value).toBe(value);
    }
    expect(countTiles(after)).toBe(expected.totalTiles);
    if (expected.mergedValues !== undefined) {
      expect(this.slideResult!.merged.map(t => t.value)).toEqual(expected.mergedValues);
    }
    return this;
  }

  thenEveryDirectionShouldReachItsEdgeWith(expectedValue: number): this {
    expect(this.allDirSlides).toHaveLength(6);
    for (const slide of this.allDirSlides) {
      expect(slide.moved).toBe(true);
      expect(slide.edgeValue).toBe(expectedValue);
    }
    return this;
  }

  thenValidationReasonShouldBe(expected: string | null): this {
    expect(this.validationReason).toBe(expected);
    return this;
  }

  thenExactlyOneNewTwoOrFourShouldSpawn(): this {
    expect(this.spawnSnapshot?.appliedCount).toBe(1);
    expect(this.spawnSnapshot?.resolvedCount).toBe(2);
    expect([2, 4]).toContain(this.spawnSnapshot?.spawnedValue);
    expect(this.spawnSnapshot?.rngChanged).toBe(true);
    return this;
  }

  thenRejectedMoveShouldLeaveStateUntouched(): this {
    expect(this.rejectedEngineState?.ok).toBe(false);
    expect(this.rejectedEngineState?.unchanged).toBe(true);
    return this;
  }

  thenReplayedGamesShouldBeIdentical(): this {
    expect(this.replayResult?.boardA).toEqual(this.replayResult?.boardB);
    expect(this.replayResult?.scoreA).toBe(this.replayResult?.scoreB);
    return this;
  }

  thenUndoShouldRestoreExactInitialStateWithoutRedo(): this {
    expect(this.undoResult?.stateRestored).toBe(true);
    expect(this.undoResult?.rngRestored).toBe(true);
    expect(this.undoResult?.canUndo).toBe(false);
    expect(this.undoResult?.hasRedo).toBe(false);
    return this;
  }

  thenTargetShouldBeAnnouncedOnceWhileKeepingPlay(targetValue: number): this {
    expect(this.targetCheck?.firstEvents).toContainEqual({
      type: 'TargetReached',
      value: targetValue,
    });
    expect(
      this.targetCheck?.secondEvents.some(e => e.type === 'TargetReached'),
    ).toBe(false);
    expect(this.targetCheck?.outcome).toBe('playing');
    return this;
  }

  thenOutcomeShouldBe(expected: GameOutcome): this {
    expect(this.evaluatedOutcome).toBe(expected);
    return this;
  }

  thenScoreShouldBe(expected: number): this {
    expect(this.computedScore).toBe(expected);
    return this;
  }

  thenTileCreationShouldFail(): this {
    expect(this.lastError).toBeDefined();
    return this;
  }
}
