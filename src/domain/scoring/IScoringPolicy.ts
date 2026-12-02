import type { GameEvent } from '../engine/GameEvent';

/**
 * Interchangeable scoring policy (Strategy), decoratable (e.g. BonusMultiplierDecorator).
 * Returns the points earned by ONE turn; the engine adds them to the state's score.
 * Rules must not add the same bonus again: points are computed once, here.
 */
export interface IScoringPolicy<TState> {
  score(previous: TState, next: TState, events: readonly GameEvent[]): number;
}
