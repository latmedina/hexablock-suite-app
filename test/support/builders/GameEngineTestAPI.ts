import { GameEngine } from '../../../src/domain/engine/GameEngine';
import type { GameEvent } from '../../../src/domain/engine/GameEvent';
import type { GameOutcome } from '../../../src/domain/engine/GameState';
import type { HexCoord } from '../../../src/domain/geometry/HexCoord';
import type { IHistoryPolicy } from '../../../src/domain/history/IHistoryPolicy';
import type { FakeCell } from '../../doubles/FakeCell';
import {
  FakeRules,
  FakeScoring,
  type FakeMove,
  type FakeState,
} from '../../doubles/FakeVariant';

type FakeEngine = GameEngine<FakeCell, FakeMove, FakeState>;
type PlayResult = ReturnType<FakeEngine['play']>;

/**
 * Layer 2 — Testing API (Fluent Builder) for generic GameEngine with a fake variant double.
 * Confines structural coupling (engine setup, observer spies, undo/redo, and assertions).
 */
export class GameEngineTestAPI {
  private sut: FakeEngine = new GameEngine<FakeCell, FakeMove, FakeState>(
    new FakeRules(),
    new FakeScoring(),
  );
  private observedEvents: GameEvent[] = [];
  private unsubscribeFn?: () => void;
  private savedState?: FakeState;
  private lastResult?: PlayResult;
  private lastCapabilities?: ReturnType<FakeEngine['capabilities']>;

  givenEngine(options: {
    readonly history?: IHistoryPolicy<FakeState>;
    readonly winTarget?: number;
  } = {}): this {
    this.sut = new GameEngine<FakeCell, FakeMove, FakeState>(
      new FakeRules(options.winTarget),
      new FakeScoring(),
      options.history,
    );
    this.observedEvents = [];
    this.unsubscribeFn = undefined;
    this.savedState = undefined;
    this.lastResult = undefined;
    return this;
  }

  givenSubscribedObserver(): this {
    this.observedEvents = [];
    this.unsubscribeFn = this.sut.subscribe({
      onEvent: event => this.observedEvents.push(event),
    });
    return this;
  }

  givenObserverUnsubscribed(): this {
    this.unsubscribeFn?.();
    return this;
  }

  givenMovesPlayed(moves: readonly FakeMove[]): this {
    for (const move of moves) {
      this.lastResult = this.sut.play(move);
    }
    return this;
  }

  givenStateCheckpoint(): this {
    this.savedState = this.sut.state;
    return this;
  }

  givenUndoneOnce(): this {
    this.sut.capabilities().undo?.undo();
    return this;
  }

  whenPlayingMove(move: FakeMove): this {
    this.lastResult = this.sut.play(move);
    return this;
  }

  whenReadingCapabilities(): this {
    this.lastCapabilities = this.sut.capabilities();
    return this;
  }

  whenUndoingTimes(times: number): this {
    const caps = this.sut.capabilities();
    this.lastCapabilities = caps;
    for (let i = 0; i < times; i += 1) {
      caps.undo?.undo();
    }
    return this;
  }

  whenRedoingOnce(): this {
    const caps = this.sut.capabilities();
    this.lastCapabilities = caps;
    caps.redo?.redo();
    return this;
  }

  whenRestarting(): this {
    this.sut.start();
    return this;
  }

  thenMoveShouldSucceed(): this {
    expect(this.lastResult?.ok).toBe(true);
    return this;
  }

  thenMoveShouldBeRejectedWith(reason: string): this {
    expect(this.lastResult).toEqual({ ok: false, reason });
    return this;
  }

  thenBoardCellShouldEqual(coord: HexCoord, expected: FakeCell): this {
    expect(this.sut.state.board.get(coord)).toEqual(expected);
    return this;
  }

  thenBoardCellShouldBeEmpty(coord: HexCoord): this {
    expect(this.sut.state.board.isEmpty(coord)).toBe(true);
    return this;
  }

  thenAllCellsShouldBeEmpty(coords: readonly HexCoord[]): this {
    expect(coords.every(coord => this.sut.state.board.isEmpty(coord))).toBe(true);
    return this;
  }

  thenScoreShouldBe(expected: number): this {
    expect(this.sut.state.score).toBe(expected);
    return this;
  }

  thenLastPointsAndEventsShouldBe(
    points: number,
    eventTypes: readonly GameEvent['type'][],
  ): this {
    expect(this.lastResult?.ok).toBe(true);
    if (this.lastResult?.ok) {
      expect(this.lastResult.points).toBe(points);
      expect(this.lastResult.events.map(e => e.type)).toEqual(eventTypes);
    }
    return this;
  }

  thenObservedEventTypesShouldBe(
    expectedTypes: readonly GameEvent['type'][],
  ): this {
    expect(this.observedEvents.map(e => e.type)).toEqual(expectedTypes);
    return this;
  }

  thenStateShouldMatchCheckpoint(): this {
    expect(this.sut.state).toBe(this.savedState);
    return this;
  }

  thenPlacedCountShouldBe(expected: number): this {
    expect(this.sut.state.placed).toBe(expected);
    return this;
  }

  thenOutcomeShouldBe(expected: GameOutcome): this {
    expect(this.sut.outcome).toBe(expected);
    return this;
  }

  thenHistoryCapabilitiesShouldBe(expected: {
    readonly hasUndo?: boolean;
    readonly hasRedo?: boolean;
    readonly canUndo?: boolean;
    readonly canRedo?: boolean;
  }): this {
    const caps = this.lastCapabilities ?? this.sut.capabilities();
    if (expected.hasUndo !== undefined) {
      expect(caps.undo !== undefined).toBe(expected.hasUndo);
    }
    if (expected.hasRedo !== undefined) {
      expect(caps.redo !== undefined).toBe(expected.hasRedo);
    }
    if (expected.canUndo !== undefined) {
      expect(caps.undo?.canUndo()).toBe(expected.canUndo);
    }
    if (expected.canRedo !== undefined) {
      expect(caps.redo?.canRedo()).toBe(expected.canRedo);
    }
    return this;
  }
}
