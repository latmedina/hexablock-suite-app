import type { IRedoable, IUndoable } from '../capabilities';
import type { IGameObserver } from './GameEvent';
import type { GameOutcome, MoveResult } from './GameState';

/**
 * Optional abilities of a running game (ISP). The UI enables the undo/redo buttons
 * only when the capability exists; Hexa Lines and Hexa Sort expose neither.
 */
export interface EngineCapabilities {
  readonly undo?: IUndoable;
  readonly redo?: IRedoable;
}

/**
 * Generic turn orchestrator: init → receive move → validate → apply → resolve → score → evaluate → notify.
 * Independent of the variant and of the UI framework.
 */
export interface IGameEngine<TMove, TState> {
  readonly state: TState;
  readonly outcome: GameOutcome;
  start(): void;
  play(move: TMove): MoveResult<TState>;
  capabilities(): EngineCapabilities;
  subscribe(observer: IGameObserver): () => void;
}
