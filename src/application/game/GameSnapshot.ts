import type { GameId } from '../../domain/IVariantFactory';
import type { GameOutcome } from '../../domain/engine/GameState';
import type { GameSession } from '../ports';

/** What every game use case returns to the presentation layer after a change. */
export interface GameSnapshot {
  readonly sessionId: string;
  readonly gameId: GameId;
  readonly levelId?: string;
  readonly state: unknown;
  readonly score: number;
  readonly outcome: GameOutcome;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /** Whether the buttons exist at all for this game (ISP: Lines and Sort show none). */
  readonly supportsUndo: boolean;
  readonly supportsRedo: boolean;
}

export const snapshotOf = (session: GameSession): GameSnapshot => {
  const { undo, redo } = session.engine.capabilities();
  const state = session.engine.state;
  return {
    sessionId: session.id,
    gameId: session.gameId,
    ...(session.levelId !== undefined && { levelId: session.levelId }),
    state,
    score: state.score,
    outcome: state.outcome,
    canUndo: undo?.canUndo() ?? false,
    canRedo: redo?.canRedo() ?? false,
    supportsUndo: undo !== undefined,
    supportsRedo: redo !== undefined,
  };
};
