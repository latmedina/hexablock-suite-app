import type { GameEvent } from '../../../src/domain/engine/GameEvent';
import type { GameOutcome } from '../../../src/domain/engine/GameState';
import type { HexCoord } from '../../../src/domain/geometry/HexCoord';
import type { IClock } from '../../../src/domain/time/IClock';
import {
  HexaFitRules,
  type FitLevelSpec,
  type FitMove,
  type FitState,
} from '../../../src/domain/variants/hexa-fit';

class ManualClock implements IClock {
  constructor(private ms = 1_000) {}

  now(): number {
    return this.ms;
  }

  advance(deltaMs: number): void {
    this.ms += deltaMs;
  }
}

/**
 * Layer 2 — Testing API (Fluent Builder) for Hexa Fit domain rules.
 * Confines structural coupling (rules, manual clock, immutable state transitions, assertions).
 */
export class HexaFitTestAPI {
  private clock = new ManualClock(1_000);
  private rules!: HexaFitRules;
  private state!: FitState;
  private previousState!: FitState;
  private validationReason: string | null = null;
  private resolvedEvents: readonly GameEvent[] = [];
  private previousOutcome: GameOutcome = 'playing';
  private evaluatedOutcome: GameOutcome = 'playing';

  givenLevel(spec: FitLevelSpec, startMs = 1_000): this {
    this.clock = new ManualClock(startMs);
    this.rules = new HexaFitRules(spec, this.clock);
    this.state = this.rules.initialState();
    this.previousState = this.state;
    return this;
  }

  givenMoveApplied(move: FitMove): this {
    this.previousState = this.state;
    this.state = this.rules.resolve(this.rules.apply(this.state, move)).state;
    return this;
  }

  givenClockAdvancedBy(deltaMs: number): this {
    this.clock.advance(deltaMs);
    return this;
  }

  whenLoadingInitialState(): this {
    this.state = this.rules.initialState();
    return this;
  }

  whenValidating(move: FitMove): this {
    this.validationReason = this.rules.validate(this.state, move);
    return this;
  }

  whenPlayingMove(move: FitMove): this {
    this.previousState = this.state;
    this.previousOutcome = this.rules.outcome(this.state);
    this.validationReason = this.rules.validate(this.state, move);
    const resolved = this.rules.resolve(this.rules.apply(this.state, move));
    this.state = resolved.state;
    this.resolvedEvents = resolved.events;
    this.evaluatedOutcome = this.rules.outcome(this.state);
    return this;
  }

  thenInitialFigureShouldMatch(expected: {
    readonly cellCount: number;
    readonly par: number;
  }): this {
    const coords = [...this.state.board.shape.coords()];
    expect(coords).toHaveLength(expected.cellCount);
    expect(coords.every(cell => this.state.board.isEmpty(cell))).toBe(true);
    expect(this.state.par).toBe(expected.par);
    expect(this.state.moves).toBe(0);
    expect(this.state.outcome).toBe('playing');
    expect(this.state.elapsedMs).toBe(0);
    return this;
  }

  thenValidationReasonShouldBe(expected: string | null): this {
    expect(this.validationReason).toBe(expected);
    return this;
  }

  thenCellShouldHoldPiece(coord: HexCoord, pieceId: string): this {
    expect(this.state.board.get(coord)).toBe(pieceId);
    return this;
  }

  thenCellShouldBeEmpty(coord: HexCoord): this {
    expect(this.state.board.isEmpty(coord)).toBe(true);
    return this;
  }

  thenPreviousStateCellShouldRemainEmpty(coord: HexCoord): this {
    expect(this.previousState.board.isEmpty(coord)).toBe(true);
    return this;
  }

  thenPieceShouldNotBePlaced(pieceId: string): this {
    expect(this.state.placements[pieceId]).toBeUndefined();
    return this;
  }

  thenPieceOrientationShouldBe(pieceId: string, orientation: number): this {
    expect(this.state.orientations[pieceId]).toBe(orientation);
    return this;
  }

  thenMoveCountShouldBe(expectedMoves: number): this {
    expect(this.state.moves).toBe(expectedMoves);
    return this;
  }

  thenElapsedMsShouldBe(expectedMs: number): this {
    expect(this.state.elapsedMs).toBe(expectedMs);
    return this;
  }

  thenResolvedEventsShouldEqual(expected: readonly GameEvent[]): this {
    expect(this.resolvedEvents).toEqual(expected);
    return this;
  }

  thenOutcomeShouldTransitionTo(
    before: GameOutcome,
    after: GameOutcome,
  ): this {
    expect(this.previousOutcome).toBe(before);
    expect(this.evaluatedOutcome).toBe(after);
    return this;
  }
}
