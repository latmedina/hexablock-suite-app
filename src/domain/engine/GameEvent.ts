/**
 * Domain events published by the engine (Observer pattern).
 * Variants may publish their own events through `resolve`; the engine adds the generic ones.
 */
export type GameEvent =
  | { readonly type: 'GameStarted' }
  | { readonly type: 'MoveApplied' }
  | { readonly type: 'MoveUndone' }
  | { readonly type: 'MoveRedone' }
  | { readonly type: 'LineCleared'; readonly lines: number; readonly cells: number }
  | { readonly type: 'StackMerged'; readonly color: string; readonly size: number }
  | { readonly type: 'StackCleared'; readonly color: string; readonly size: number }
  | { readonly type: 'TileMerged'; readonly value: number }
  /** Hexa Merge reached its target tile: the UI shows the victory screen with "keep playing". */
  | { readonly type: 'TargetReached'; readonly value: number }
  | { readonly type: 'PieceRotated' }
  | { readonly type: 'ScoreChanged'; readonly score: number; readonly points: number }
  | { readonly type: 'Victory' }
  | { readonly type: 'GameOver' };

export interface IGameObserver {
  onEvent(event: GameEvent): void;
}
