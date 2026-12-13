import type { GameEvent } from './GameEvent';
import type { GameOutcome, GameState } from './GameState';

export type { GameOutcome } from './GameState';

/** Result of the resolution rule: the new state plus the events it produced. */
export interface Resolution<TState> {
  readonly state: TState;
  readonly events: readonly GameEvent[];
}

/**
 * Contract implemented by every variant (Strategy pattern).
 * The engine never branches on the concrete variant (LSP).
 *
 * Bounded generic: TState extends GameState<TCell>, so the board inside the state is
 * typed by the same TCell the variant declares (Color, PieceId, ColorStack, Tile).
 */
export interface IGameRules<TCell, TMove, TState extends GameState<TCell>> {
  initialState(): TState;
  /** Returns null when the move is valid, otherwise an i18n reason key. Must not mutate. */
  validate(state: TState, move: TMove): string | null;
  apply(state: TState, move: TMove): TState;
  /** Lines (Lines), nothing (Fit), cascade (Sort), merge (Merge). */
  resolve(state: TState): Resolution<TState>;
  outcome(state: TState): GameOutcome;
}
