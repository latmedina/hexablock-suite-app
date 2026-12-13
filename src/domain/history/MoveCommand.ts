/**
 * Command pattern: one executed move, stored as the immutable states around it.
 * Because states are immutable (Prototype through structural sharing), keeping
 * both references is enough to undo and redo.
 */
export class MoveCommand<TState> {
  constructor(
    readonly before: TState,
    readonly after: TState,
  ) {}
}
