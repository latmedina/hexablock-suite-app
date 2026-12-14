import type { GameState } from '../../domain/engine/GameState';
import type { IGameEngine } from '../../domain/engine/IGameEngine';
import type { GameId, VariantContext } from '../../domain/IVariantFactory';
import type { IProgressModel, ProgressSnapshot } from '../../domain/scoring/IProgressModel';

/** Ports (interfaces) owned by the application layer; adapters implement them (DIP). */

export interface IProgressRepository {
  get(gameId: string, levelId?: string): Promise<ProgressSnapshot | undefined>;
  save(snapshot: ProgressSnapshot): Promise<void>;
  all(gameId: string): Promise<readonly ProgressSnapshot[]>;
}

export interface LevelRecord<TSpec = unknown> {
  readonly gameId: string;
  readonly levelId: string;
  readonly order: number;
  readonly version: number;
  readonly spec: TSpec;
}

export interface ILevelRepository<TLevel = LevelRecord<unknown>> {
  list(gameId: string): Promise<readonly TLevel[]>;
  get(gameId: string, levelId: string): Promise<TLevel | undefined>;
  refresh?(gameId: string): Promise<readonly TLevel[]>;
}

export interface ILogger {
  info(message: string, data?: unknown): void;
  error(message: string, error?: unknown): void;
}

export interface ISession {
  isAuthenticated(): boolean;
  token(): string | undefined;
}

export interface ISessionController extends ISession {
  restore(): Promise<void>;
  setToken(token: string): Promise<void>;
  clear(): Promise<void>;
}

export type { IClock } from '../../domain/time/IClock';

// ---- Game sessions (CORE-03) ----

/** A running game seen from the application layer: the variant's types are erased here. */
export type AnyEngine = IGameEngine<unknown, GameState<unknown>>;

/** Starts any registered game. Implemented by VariantRegistry in src/main. */
export interface IVariantCatalog {
  ids(): readonly GameId[];
  has(gameId: GameId): boolean;
  create(gameId: GameId, context: VariantContext): AnyEngine;
  /** How this game keeps progress: high score (endless) or levels with stars. */
  progress(gameId: GameId): IProgressModel;
}

export interface GameSession {
  readonly id: string;
  readonly gameId: GameId;
  readonly levelId?: string;
  readonly startedAt: number;
  readonly engine: AnyEngine;
}

/** Where running games are kept. Throws ApplicationError('session.notFound') on a missing id. */
export interface IGameSessions {
  save(session: GameSession): void;
  get(id: string): GameSession;
  remove(id: string): void;
}

export interface IIdGenerator {
  next(): string;
}

export type * from './api';
export type { IKeyValueStorage } from './storage';
