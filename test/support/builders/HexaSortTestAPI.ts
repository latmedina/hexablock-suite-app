import type { HexCoord } from '../../../src/domain/geometry/HexCoord';
import type {
  LevelDefinition,
  VariantContext,
} from '../../../src/domain/IVariantFactory';
import { GameEngine } from '../../../src/domain/engine/GameEngine';
import type { GameEvent } from '../../../src/domain/engine/GameEvent';
import { NoHistory } from '../../../src/domain/history/histories';
import type { IPieceSource } from '../../../src/domain/pieces/IPieceSource';
import { SeededRandom } from '../../../src/domain/random/SeededRandom';
import type { ProgressSnapshot } from '../../../src/domain/scoring/IProgressModel';
import {
  appendRun,
  HexaSortFactory,
  HexaSortRules,
  SortScoring,
  splitTopRun,
  StackTraySource,
  topRunLength,
  type Color,
  type ColorStack,
  type HexaSortMove,
  type HexaSortSpec,
  type HexaSortState,
} from '../../../src/domain/variants/hexa-sort';
import type { ScriptedSortScenario } from '../mothers/HexaSortMother';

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

type SortEngine = GameEngine<ColorStack, HexaSortMove, HexaSortState>;
type SortPlayResult = ReturnType<SortEngine['play']>;
type ErrorConstructor = new (...args: never[]) => Error;

/**
 * Layer 2 — Testing API (Fluent Builder) for the Hexa Sort domain variant.
 * Confines structural coupling (factory, engine wiring, scripted source, replay, assertions).
 */
export class HexaSortTestAPI {
  private readonly factory = new HexaSortFactory();
  private sut?: SortEngine;
  private observedEvents: GameEvent[] = [];
  private stateBeforeMove?: HexaSortState;
  private lastResult?: SortPlayResult;
  private lastError?: unknown;
  private recordedProgress?: ProgressSnapshot;
  private trayBatchA: ColorStack[] = [];
  private trayBatchB: ColorStack[] = [];
  private replayStateA?: HexaSortState;
  private replayStateB?: HexaSortState;
  private originalStack?: ColorStack;
  private splitResult?: ReturnType<typeof splitTopRun>;
  private appendedStack?: ColorStack;

  private attach(engine: SortEngine): SortEngine {
    this.sut = engine;
    this.observedEvents = [];
    this.sut.subscribe({ onEvent: (event) => this.observedEvents.push(event) });
    return engine;
  }

  givenDefaultEngine(seed = 42): this {
    const context: VariantContext = { seed, clock: dummyClock };
    this.attach(this.factory.createEngine(context));
    return this;
  }

  givenScriptedScenario(scenario: ScriptedSortScenario): this {
    const engine = new GameEngine(
      new HexaSortRules({
        spec: scenario.spec,
        stackSource: new ScriptedStackSource(scenario.scriptedStacks),
      }),
      new SortScoring(),
      new NoHistory<HexaSortState>(),
    );
    this.attach(engine);
    return this;
  }

  whenCreatingEngineForLevel(level: LevelDefinition<unknown>, seed = 1): this {
    this.lastError = undefined;
    try {
      this.attach(
        this.factory.createEngine({ seed, level, clock: dummyClock }),
      );
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  whenPlacingStackAt(coord: HexCoord): this {
    this.stateBeforeMove = this.sut!.state;
    this.lastResult = this.sut!.play({ at: coord });
    return this;
  }

  whenRecordingProgressAndLowerRetry(
    levelId: string,
    highScore: number,
    lowerScore: number,
  ): this {
    const first = this.factory.progress.record(undefined, {
      gameId: 'hexa-sort',
      levelId,
      score: highScore,
    });
    this.recordedProgress = this.factory.progress.record(first, {
      gameId: 'hexa-sort',
      levelId,
      score: lowerScore,
    });
    return this;
  }

  whenRunningDenseSeededGameTwice(seed: number, maxTurns = 25): this {
    const play = (): HexaSortState => {
      const engine = this.factory.createEngine({ seed, clock: dummyClock });
      const coords = [...engine.state.board.shape.coords()];
      for (let turn = 0; turn < maxTurns && engine.outcome === 'playing'; turn += 1) {
        const empty = coords.find((c) => engine.state.board.isEmpty(c));
        if (empty === undefined) break;
        engine.play({ at: empty });
      }
      return engine.state;
    };
    this.replayStateA = play();
    this.replayStateB = play();
    return this;
  }

  whenDrawingTwoSeededBatches(
    colors: readonly Color[],
    seed: number,
    count: number,
  ): this {
    const sourceA = new StackTraySource(colors, new SeededRandom(seed));
    const sourceB = new StackTraySource(colors, new SeededRandom(seed));
    this.trayBatchA = Array.from({ length: count }, () => sourceA.next());
    this.trayBatchB = Array.from({ length: count }, () => sourceB.next());
    return this;
  }

  whenSplittingAndAppendingStack(
    stack: ColorStack,
    extra: ColorStack,
  ): this {
    this.originalStack = stack;
    this.splitResult = splitTopRun(stack);
    this.appendedStack = appendRun(stack, extra);
    return this;
  }

  thenDefaultBoardShouldMatchSpec(): this {
    expect(this.factory.gameId).toBe('hexa-sort');
    expect([...this.sut!.state.board.shape.coords()]).toHaveLength(19);
    expect(this.sut!.capabilities().undo).toBeUndefined();
    expect(this.sut!.capabilities().redo).toBeUndefined();
    expect(this.sut!.state.offered.length).toBeGreaterThanOrEqual(2);
    expect(this.sut!.state.offered.length).toBeLessThanOrEqual(6);
    expect(this.sut!.outcome).toBe('playing');
    return this;
  }

  thenProgressShouldKeepBestScoreAndUnlockNextLevel(
    expectedBestScore: number,
  ): this {
    expect(this.recordedProgress?.score).toBe(expectedBestScore);
    expect(this.factory.progress.isUnlocked('sort-01', [])).toBe(true);
    expect(this.factory.progress.isUnlocked('sort-02', [])).toBe(false);
    expect(
      this.factory.progress.isUnlocked('sort-02', [this.recordedProgress!]),
    ).toBe(true);
    expect(
      this.factory.progress.isUnlocked('sort-03', [this.recordedProgress!]),
    ).toBe(false);
    return this;
  }

  thenMoveShouldBeRejectedWithUnchangedState(expectedReason: string): this {
    expect(this.lastResult).toEqual({ ok: false, reason: expectedReason });
    expect(this.sut!.state).toBe(this.stateBeforeMove);
    expect(this.sut!.state.rngState).toBe(this.stateBeforeMove!.rngState);
    return this;
  }

  thenMoveShouldSucceed(): this {
    expect(this.lastResult?.ok).toBe(true);
    return this;
  }

  thenCellShouldContain(coord: HexCoord, expected: readonly Color[]): this {
    expect(this.sut!.state.board.get(coord)).toEqual(expected);
    return this;
  }

  thenCellShouldBeEmpty(coord: HexCoord): this {
    expect(this.sut!.state.board.isEmpty(coord)).toBe(true);
    return this;
  }

  thenScoreAndGoalsShouldBe(expectedScore: number, expectedGoals: number): this {
    expect(this.sut!.state.score).toBe(expectedScore);
    expect(this.sut!.state.goals).toBe(expectedGoals);
    if (this.lastResult?.ok) {
      expect(this.lastResult.points).toBe(expectedScore);
    }
    return this;
  }

  thenOutcomeShouldBe(expected: 'playing' | 'victory' | 'defeat'): this {
    expect(this.sut!.outcome).toBe(expected);
    return this;
  }

  thenResultShouldEmitEvent(event: GameEvent): this {
    expect(this.lastResult?.ok).toBe(true);
    if (this.lastResult?.ok) {
      expect(this.lastResult.events).toContainEqual(event);
    }
    return this;
  }

  thenObservedEventsShouldInclude(event: GameEvent): this {
    expect(this.observedEvents).toContainEqual(event);
    return this;
  }

  thenReplaysShouldBeIdenticalAndStable(): this {
    const first = this.replayStateA!;
    const second = this.replayStateB!;
    const snapshot = (state: HexaSortState) =>
      [...state.board.shape.coords()].map((c) => state.board.get(c) ?? null);
    expect(snapshot(first)).toEqual(snapshot(second));
    expect(first.score).toBe(second.score);
    expect(first.goals).toBe(second.goals);
    for (const coord of first.board.shape.coords()) {
      const stack = first.board.get(coord);
      if (stack !== undefined) {
        expect(topRunLength(stack)).toBeLessThan(10);
      }
    }
    return this;
  }

  thenSeededBatchesShouldBeReproducibleAndBounded(): this {
    expect(this.trayBatchA).toEqual(this.trayBatchB);
    for (const stack of this.trayBatchA) {
      expect(stack.length).toBeGreaterThanOrEqual(2);
      expect(stack.length).toBeLessThanOrEqual(6);
      const distinct = new Set(stack);
      expect(distinct.size).toBeGreaterThanOrEqual(1);
      expect(distinct.size).toBeLessThanOrEqual(3);
    }
    return this;
  }

  thenBlockedLevelShouldBeLoaded(
    expectedCellCount: number,
    blockedCoord: HexCoord,
    expectedGoals: number,
  ): this {
    expect(this.lastError).toBeUndefined();
    expect([...this.sut!.state.board.shape.coords()]).toHaveLength(
      expectedCellCount,
    );
    expect(this.sut!.state.board.shape.contains(blockedCoord)).toBe(false);
    expect(this.sut!.state.targetGoals).toBe(expectedGoals);
    return this;
  }

  thenItShouldFailWith(errorClass: ErrorConstructor): this {
    expect(this.lastError).toBeInstanceOf(errorClass);
    return this;
  }

  thenStackOperationsShouldBeImmutable(expected: {
    readonly original: readonly Color[];
    readonly splitColor: Color;
    readonly splitRun: readonly Color[];
    readonly splitRemaining: readonly Color[];
    readonly appended: readonly Color[];
  }): this {
    expect(this.originalStack).toEqual(expected.original);
    expect(this.splitResult?.color).toBe(expected.splitColor);
    expect(this.splitResult?.run).toEqual(expected.splitRun);
    expect(this.splitResult?.remaining).toEqual(expected.splitRemaining);
    expect(this.appendedStack).toEqual(expected.appended);
    return this;
  }
}
