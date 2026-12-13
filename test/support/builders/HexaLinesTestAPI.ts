import type { GameEvent } from '../../../src/domain/engine/GameEvent';
import type { GameOutcome } from '../../../src/domain/engine/GameState';
import type { HexCoord } from '../../../src/domain/geometry/HexCoord';
import { HexGeometry } from '../../../src/domain/geometry/HexGeometry';
import {
  HexaLinesFactory,
  HexaLinesRules,
  LineClearScoring,
  SHAPES,
  type LinesMove,
  type LinesPiece,
  type LinesState,
} from '../../../src/domain/variants/hexa-lines';

const isConnected = (cells: readonly HexCoord[]): boolean => {
  const seen = new Set(['0,0']);
  const queue: HexCoord[] = [cells[0]!];
  while (queue.length > 0) {
    const cur = queue.pop()!;
    for (const neighbor of HexGeometry.neighbors(cur)) {
      const key = `${neighbor.q},${neighbor.r}`;
      if (!seen.has(key) && cells.some(c => c.q === neighbor.q && c.r === neighbor.r)) {
        seen.add(key);
        queue.push(neighbor);
      }
    }
  }
  return seen.size === cells.length;
};

/**
 * Layer 2 — Testing API (Fluent Builder) for Hexa Lines domain rules, scoring, and factory.
 * Confines structural coupling (rules/engine setup, catalog checks, and assertions).
 */
export class HexaLinesTestAPI {
  private rules = new HexaLinesRules(1);
  private readonly scoring = new LineClearScoring();
  private readonly factory = new HexaLinesFactory();
  private state: LinesState = this.rules.initialState();
  private previousState: LinesState = this.state;
  private validationReason: string | null = null;
  private resolvedEvents: readonly GameEvent[] = [];
  private computedScore = 0;
  private evaluatedOutcome: GameOutcome = 'playing';
  private dealtTrays?: readonly [
    readonly (LinesPiece | null)[],
    readonly (LinesPiece | null)[],
  ];
  private engineResult?: {
    readonly ok: boolean;
    readonly score: number;
    readonly expectedSize: number;
    readonly hasUndo: boolean;
  };

  givenRules(seed = 1): this {
    this.rules = new HexaLinesRules(seed);
    this.state = this.rules.initialState();
    this.previousState = this.state;
    return this;
  }

  givenState(state: LinesState, seed = 1): this {
    this.rules = new HexaLinesRules(seed);
    this.state = state;
    this.previousState = state;
    return this;
  }

  whenCreatingInitialState(): this {
    this.state = this.rules.initialState();
    return this;
  }

  whenValidating(move: LinesMove): this {
    this.validationReason = this.rules.validate(this.state, move);
    return this;
  }

  whenApplyingOnly(move: LinesMove): this {
    this.previousState = this.state;
    this.state = this.rules.apply(this.state, move);
    return this;
  }

  whenPlayingTurn(move: LinesMove): this {
    this.previousState = this.state;
    const applied = this.rules.apply(this.state, move);
    const resolved = this.rules.resolve(applied);
    this.state = resolved.state;
    this.resolvedEvents = resolved.events;
    this.computedScore = this.scoring.score(
      this.previousState,
      this.state,
      this.resolvedEvents,
    );
    return this;
  }

  whenScoring(state: LinesState, events: readonly GameEvent[]): this {
    this.computedScore = this.scoring.score(state, state, events);
    return this;
  }

  whenEvaluatingOutcome(): this {
    this.evaluatedOutcome = this.rules.outcome(this.state);
    return this;
  }

  whenDealingTwoSeededTrays(seed: number): this {
    const ctx = { seed, clock: { now: () => 0 } };
    this.dealtTrays = [
      this.factory.createEngine(ctx).state.tray,
      this.factory.createEngine(ctx).state.tray,
    ];
    return this;
  }

  whenPlayingFirstPieceThroughEngine(seed: number, anchor: HexCoord): this {
    const engine = this.factory.createEngine({ seed, clock: { now: () => 0 } });
    const index = engine.state.tray.findIndex(piece => piece !== null);
    const expectedSize = engine.state.tray[index]!.cells.length;
    const result = engine.play({ pieceIndex: index, anchor });
    this.engineResult = {
      ok: result.ok,
      score: engine.state.score,
      expectedSize,
      hasUndo: engine.capabilities().undo !== undefined,
    };
    return this;
  }

  thenInitialStateShouldBeValid(): this {
    expect([...this.state.board.shape.coords()]).toHaveLength(61);
    expect(this.state.tray.filter(p => p !== null)).toHaveLength(3);
    expect(this.state.outcome).toBe('playing');
    return this;
  }

  thenValidationReasonShouldBe(expected: string | null): this {
    expect(this.validationReason).toBe(expected);
    return this;
  }

  thenResolvedEventsShouldEqual(expected: readonly GameEvent[]): this {
    expect(this.resolvedEvents).toEqual(expected);
    return this;
  }

  thenBoardShouldBeCompletelyEmpty(): this {
    expect(
      [...this.state.board.shape.coords()].every(c => this.state.board.isEmpty(c)),
    ).toBe(true);
    return this;
  }

  thenStreakAndScoreShouldBe(streak: number, score: number): this {
    expect(this.state.streak).toBe(streak);
    expect(this.computedScore).toBe(score);
    return this;
  }

  thenScoreShouldBe(expected: number): this {
    expect(this.computedScore).toBe(expected);
    return this;
  }

  thenTrayShouldBeRefilledWithNewRng(): this {
    expect(this.state.tray.filter(p => p !== null)).toHaveLength(3);
    expect(this.state.rngState).not.toBe(this.previousState.rngState);
    return this;
  }

  thenOutcomeShouldBe(expected: GameOutcome): this {
    expect(this.evaluatedOutcome).toBe(expected);
    return this;
  }

  thenDealtTraysShouldBeIdentical(): this {
    expect(this.dealtTrays?.[0]).toEqual(this.dealtTrays?.[1]);
    return this;
  }

  thenEngineMoveShouldAddPieceSizeWithoutUndo(): this {
    expect(this.engineResult?.ok).toBe(true);
    expect(this.engineResult?.score).toBe(this.engineResult?.expectedSize);
    expect(this.engineResult?.hasUndo).toBe(false);
    return this;
  }

  thenAllCatalogShapesShouldBeConnectedPolyhexes(): this {
    for (const shape of SHAPES) {
      expect(shape.cells.length >= 1 && shape.cells.length <= 5).toBe(true);
      expect(shape.cells[0]).toEqual({ q: 0, r: 0 });
      expect(isConnected(shape.cells)).toBe(true);
    }
    return this;
  }
}
