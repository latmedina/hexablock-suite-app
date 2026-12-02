import type { GameEvent } from './GameEvent';
import type { MoveResult } from './GameState';

/**
 * Template Method: the skeleton of a turn is fixed here and cannot be reordered by a
 * subclass. Concrete steps are supplied by the subclass (GameEngine), which in turn
 * delegates the variant-specific ones to the injected IGameRules strategy.
 */
export abstract class TurnTemplate<TMove, TState> {
  play(move: TMove): MoveResult<TState> {
    const before = this.current();
    const reason = this.check(before, move);
    if (reason !== null) return { ok: false, reason };

    const applied = this.applyMove(before, move);
    const { state: resolved, events: ruleEvents } = this.resolveBoard(applied);
    const points = this.scorePoints(before, resolved, ruleEvents);
    const after = this.evaluate(resolved, points);
    this.commit(before, after);

    const events = [...ruleEvents, ...this.turnEvents(after, points)];
    this.publish(events);
    return { ok: true, state: after, events, points };
  }

  protected abstract current(): TState;
  /** Returns null when the move may be played, otherwise an i18n reason key. */
  protected abstract check(state: TState, move: TMove): string | null;
  protected abstract applyMove(state: TState, move: TMove): TState;
  protected abstract resolveBoard(state: TState): { state: TState; events: readonly GameEvent[] };
  protected abstract scorePoints(before: TState, after: TState, events: readonly GameEvent[]): number;
  /** Writes score and outcome into the resolved state. */
  protected abstract evaluate(state: TState, points: number): TState;
  protected abstract commit(before: TState, after: TState): void;
  protected abstract turnEvents(after: TState, points: number): readonly GameEvent[];
  protected abstract publish(events: readonly GameEvent[]): void;
}
