import type { IHistoryPolicy } from './IHistoryPolicy';
import { MoveCommand } from './MoveCommand';

/** No history at all: Hexa Lines and Hexa Sort. */
export class NoHistory<TState> implements IHistoryPolicy<TState> {
  readonly supportsUndo = false;
  readonly supportsRedo = false;
  record(): void {}
  canUndo(): boolean {
    return false;
  }
  undo(): TState | undefined {
    return undefined;
  }
  canRedo(): boolean {
    return false;
  }
  redo(): TState | undefined {
    return undefined;
  }
  clear(): void {}
}

/** Undo only, keeping the last `limit` moves: Hexa Merge uses limit 1. */
export class UndoHistory<TState> implements IHistoryPolicy<TState> {
  readonly supportsUndo = true;
  readonly supportsRedo = false;
  private readonly done: MoveCommand<TState>[] = [];

  constructor(private readonly limit: number) {
    if (!Number.isSafeInteger(limit) || limit < 1) throw new RangeError('Undo limit must be a positive integer.');
  }

  record(before: TState, after: TState): void {
    this.done.push(new MoveCommand(before, after));
    if (this.done.length > this.limit) this.done.shift();
  }
  canUndo(): boolean {
    return this.done.length > 0;
  }
  undo(): TState | undefined {
    return this.done.pop()?.before;
  }
  canRedo(): boolean {
    return false;
  }
  redo(): TState | undefined {
    return undefined;
  }
  clear(): void {
    this.done.length = 0;
  }
}

/** Unlimited undo and redo: Hexa Fit. A new move after an undo discards the redo branch. */
export class UndoRedoHistory<TState> implements IHistoryPolicy<TState> {
  readonly supportsUndo = true;
  readonly supportsRedo = true;
  private readonly done: MoveCommand<TState>[] = [];
  private readonly undone: MoveCommand<TState>[] = [];

  record(before: TState, after: TState): void {
    this.done.push(new MoveCommand(before, after));
    this.undone.length = 0;
  }
  canUndo(): boolean {
    return this.done.length > 0;
  }
  undo(): TState | undefined {
    const command = this.done.pop();
    if (command === undefined) return undefined;
    this.undone.push(command);
    return command.before;
  }
  canRedo(): boolean {
    return this.undone.length > 0;
  }
  redo(): TState | undefined {
    const command = this.undone.pop();
    if (command === undefined) return undefined;
    this.done.push(command);
    return command.after;
  }
  clear(): void {
    this.done.length = 0;
    this.undone.length = 0;
  }
}
