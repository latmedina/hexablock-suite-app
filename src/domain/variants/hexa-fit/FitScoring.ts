import type { GameEvent } from '../../engine/GameEvent';
import type { IScoringPolicy } from '../../scoring/IScoringPolicy';
import type { FitState } from './HexaFitTypes';
import { isFigureCovered } from './HexaFitRules';

export type FitStars = 1 | 2 | 3;

export interface FitResult {
  readonly moves: number;
  readonly par: number;
  readonly seconds: number;
  readonly timeLimitSec: number;
}

/** Score = max(100, 1000 − 20 × (moves − par) − seconds). Example: 6 pieces, 9 moves, 80 s → 860. */
export const fitScore = (moves: number, par: number, seconds: number): number => Math.max(100, 1000 - 20 * (moves - par) - seconds);

/** 3 stars: moves ≤ par and time ≤ limit; 2 stars: moves ≤ 2 × par; 1 star: completed. */
export const fitStars = ({ moves, par, seconds, timeLimitSec }: FitResult): FitStars => {
  if (moves <= par && seconds <= timeLimitSec) return 3;
  return moves <= 2 * par ? 2 : 1;
};

const secondsOf = (state: FitState): number => Math.floor(state.elapsedMs / 1000);

/** Stars of a finished level; 0 while the figure is not covered. */
export const starsFor = (state: FitState): FitStars | 0 =>
  state.outcome === 'victory' ? fitStars({ moves: state.moves, par: state.par, seconds: secondsOf(state), timeLimitSec: state.timeLimitSec }) : 0;

/** Strategy: no points per move; the whole level score is earned on the turn that covers the figure. */
export class FitScoring implements IScoringPolicy<FitState> {
  score(_previous: FitState, next: FitState, _events: readonly GameEvent[]): number {
    return isFigureCovered(next.board) ? fitScore(next.moves, next.par, secondsOf(next)) : 0;
  }
}
