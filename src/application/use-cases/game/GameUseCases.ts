import type { GameEvent } from '../../../domain/engine/GameEvent';
import type { GameId, LevelDefinition } from '../../../domain/IVariantFactory';
import type { IClock } from '../../../domain/time/IClock';
import { ApplicationError } from '../../ApplicationError';
import { snapshotOf, type GameSnapshot } from '../../game/GameSnapshot';
import type { IGameSessions, IIdGenerator, IVariantCatalog } from '../../ports';
import type { IUseCase } from '../IUseCase';

/**
 * The four game use cases. Each one serves the four variants: there is no use case per game
 * (assignment 3.4). They know only the catalog, the session store and the clock (DIP).
 */

export interface StartGameInput {
  readonly gameId: GameId;
  /** Omit for a random seed taken from the clock; tests always pass one. */
  readonly seed?: number;
  readonly level?: LevelDefinition<unknown>;
}

export class StartGameUseCase implements IUseCase<StartGameInput, GameSnapshot> {
  constructor(
    private readonly catalog: IVariantCatalog,
    private readonly sessions: IGameSessions,
    private readonly clock: IClock,
    private readonly ids: IIdGenerator,
  ) {}

  async execute(input: StartGameInput): Promise<GameSnapshot> {
    if (input.level !== undefined && input.level.gameId !== input.gameId) throw new ApplicationError('level.wrongGame');
    const startedAt = this.clock.now();
    const engine = this.catalog.create(input.gameId, {
      seed: input.seed ?? startedAt,
      clock: this.clock,
      ...(input.level !== undefined && { level: input.level }),
    });
    const session = {
      id: this.ids.next(),
      gameId: input.gameId,
      ...(input.level !== undefined && { levelId: input.level.levelId }),
      startedAt,
      engine,
    };
    this.sessions.save(session);
    return snapshotOf(session);
  }
}

export interface ApplyMoveInput {
  readonly sessionId: string;
  /** Built by the gesture adapter registered for this game id. */
  readonly move: unknown;
}

export type ApplyMoveOutput =
  | { readonly ok: true; readonly snapshot: GameSnapshot; readonly events: readonly GameEvent[]; readonly points: number }
  | { readonly ok: false; readonly snapshot: GameSnapshot; readonly reason: string };

export class ApplyMoveUseCase implements IUseCase<ApplyMoveInput, ApplyMoveOutput> {
  constructor(private readonly sessions: IGameSessions) {}

  async execute(input: ApplyMoveInput): Promise<ApplyMoveOutput> {
    const session = this.sessions.get(input.sessionId);
    const result = session.engine.play(input.move);
    const snapshot = snapshotOf(session);
    return result.ok
      ? { ok: true, snapshot, events: result.events, points: result.points }
      : { ok: false, snapshot, reason: result.reason };
  }
}

export interface SessionInput {
  readonly sessionId: string;
}

export class UndoMoveUseCase implements IUseCase<SessionInput, GameSnapshot> {
  constructor(private readonly sessions: IGameSessions) {}

  async execute(input: SessionInput): Promise<GameSnapshot> {
    const session = this.sessions.get(input.sessionId);
    const undo = session.engine.capabilities().undo;
    if (undo === undefined) throw new ApplicationError('history.unsupported');
    if (undo.canUndo()) undo.undo();
    return snapshotOf(session);
  }
}

export class RedoMoveUseCase implements IUseCase<SessionInput, GameSnapshot> {
  constructor(private readonly sessions: IGameSessions) {}

  async execute(input: SessionInput): Promise<GameSnapshot> {
    const session = this.sessions.get(input.sessionId);
    const redo = session.engine.capabilities().redo;
    if (redo === undefined) throw new ApplicationError('history.unsupported');
    if (redo.canRedo()) redo.redo();
    return snapshotOf(session);
  }
}
