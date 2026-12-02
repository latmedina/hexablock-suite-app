/**
 * How a variant keeps its move history (Strategy). Each recorded move is a command
 * holding immutable before/after snapshots (Command + Prototype), so undo is O(1)
 * and never recomputes the rules.
 *
 *  - NoHistory          → Hexa Lines, Hexa Sort (no undo)
 *  - UndoHistory(1)     → Hexa Merge (undo one move)
 *  - UndoRedoHistory()  → Hexa Fit (unlimited undo and redo)
 */
export interface IHistoryPolicy<TState> {
  readonly supportsUndo: boolean;
  readonly supportsRedo: boolean;
  record(before: TState, after: TState): void;
  canUndo(): boolean;
  /** Returns the state to restore, or undefined when there is nothing to undo. */
  undo(): TState | undefined;
  canRedo(): boolean;
  redo(): TState | undefined;
  clear(): void;
}
