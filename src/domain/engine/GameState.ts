import type { IHexBoard } from '../board/IHexBoard';
import type { GameEvent } from './GameEvent';

export type GameOutcome = 'playing' | 'victory' | 'defeat';

/**
 * Minimum state shared by every variant. Binding the board to TCell here is what makes
 * TCell a real type parameter of the engine instead of a decorative one.
 *
 * States are plain immutable objects: the engine replaces `score` and `outcome`
 * with a spread copy, so a variant state must not be a class instance.
 */
export interface GameState<TCell> {
  readonly board: IHexBoard<TCell>;
  readonly score: number;
  readonly outcome: GameOutcome;
}

/** Result of one turn. A rejected move never changes state, history, score or seed. */
export type MoveResult<TState> =
  | {
      readonly ok: true;
      readonly state: TState;
      readonly events: readonly GameEvent[];
      readonly points: number;
    }
  | {
      readonly ok: false;
      /** i18n key the UI can translate, e.g. 'move.cellOccupied'. */
      readonly reason: string;
    };
