import { HttpApiClient } from '../adapters/http/HttpApiClient';
import { AsyncStorageProgressRepository } from '../adapters/repositories/AsyncStorageProgressRepository';
import { CachedRemoteLevelRepository } from '../adapters/repositories/CachedRemoteLevelRepository';
import { InMemoryGameSessions } from '../adapters/repositories/InMemoryGameSessions';
import { SessionManager } from '../adapters/session/SessionManager';
import { GameSessionViewModel, type GameEventSink } from '../adapters/viewmodels/GameSessionViewModel';
import type {
  IClock,
  IHttpTransport,
  IIdGenerator,
  IKeyValueStorage,
  ILevelRepository,
  ILogger,
  ITokenStore,
  IVariantCatalog,
  RemoteUser,
} from '../application/ports';
import type { IDelay } from '../application/ports/aspects';
import type { IUseCase } from '../application/use-cases/IUseCase';
import {
  ApplyMoveUseCase,
  RedoMoveUseCase,
  StartGameUseCase,
  UndoMoveUseCase,
  type SessionInput,
} from '../application/use-cases/game/GameUseCases';
import { GetGameProgressUseCase } from '../application/use-cases/progress/GetGameProgressUseCase';
import { RecordGameResultUseCase } from '../application/use-cases/progress/RecordGameResultUseCase';
import { SaveProgressUseCase } from '../application/use-cases/progress/SaveProgressUseCase';
import {
  GetLeaderboardUseCase,
  SubmitLeaderboardScoreUseCase,
  SyncProgressUseCase,
} from '../application/use-cases/sync/SyncProgressUseCase';
import type { LevelDefinition } from '../domain/IVariantFactory';
import type { ProgressSnapshot } from '../domain/scoring/IProgressModel';
import { FetchHttpTransport } from '../infrastructure/http/FetchHttpTransport';
import { InMemoryTokenStore, KeyValueTokenStore } from '../infrastructure/http/SecureTokenStore';
import { BundledLevelRepository } from '../infrastructure/levels/BundledLevelRepository';
import { ConsoleLogger } from '../infrastructure/logging/ConsoleLogger';
import { InMemoryMetrics } from '../infrastructure/metrics/InMemoryMetrics';
import { InMemoryKeyValueStorage } from '../infrastructure/storage/InMemoryKeyValueStorage';
import { SystemClock } from '../infrastructure/time/SystemClock';
import { authorized, realDelay, resilient, traced, type AspectDeps } from './aspects';
import { createInputRegistry, createPresenterRegistry, createVariantRegistry } from './variants';

const AUTH_EMAIL_KEY = 'hexablock.auth.email.v1';
const AUTH_USERNAME_KEY = 'hexablock.auth.username.v1';
const API_URL_KEY = 'hexablock.api.url.v1';

const deriveDisplayName = (email: string): string => {
  const local = email.split('@')[0]?.trim() ?? '';
  return local.length > 0 ? local : email;
};

const resolveDefaultApiUrl = (): string => {
  const envUrl = typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_API_URL : undefined;
  return envUrl !== undefined && envUrl.trim().length > 0 ? envUrl.trim().replace(/\/+$/, '') : 'http://localhost:3000';
};

/**
 * Composition root: the only place that knows concrete classes. The aspects (AOP-01) wrap the use
 * cases here, so no use case ever calls a logger or a timer. Sound: `createAudio()` in ./audio.ts.
 */
export interface ContainerOptions {
  readonly catalog?: IVariantCatalog;
  readonly clock?: IClock;
  readonly ids?: IIdGenerator;
  readonly logger?: ILogger;
  readonly delay?: IDelay;
  readonly levels?: ILevelRepository<LevelDefinition<unknown>>;
  /** Where progress is kept: AsyncStorage in the app, memory in tests (the default). */
  readonly storage?: IKeyValueStorage;
  /** REST API base URL (defaults to EXPO_PUBLIC_API_URL or http://localhost:3000). */
  readonly apiBaseUrl?: string;
  /** HTTP transport (FetchHttpTransport in the app, fake transport in tests). */
  readonly transport?: IHttpTransport;
  /** JWT token persistence (KeyValueTokenStore over storage in the app, in-memory in tests). */
  readonly tokenStore?: ITokenStore;
}

export const createContainer = (options: ContainerOptions = {}) => {
  const catalog = options.catalog ?? createVariantRegistry();
  const clock = options.clock ?? new SystemClock();
  let counter = 0;
  const ids = options.ids ?? { next: () => `s${clock.now().toString(36)}-${(counter++).toString(36)}` };
  const sessions = new InMemoryGameSessions();
  const metrics = new InMemoryMetrics();
  const deps: AspectDeps = { logger: options.logger ?? new ConsoleLogger(), clock, metrics, delay: options.delay ?? realDelay };

  const storage = options.storage ?? new InMemoryKeyValueStorage();
  const defaultApiUrl = (options.apiBaseUrl ?? resolveDefaultApiUrl()).replace(/\/+$/, '');
  let currentApiUrl = defaultApiUrl;

  const tokenStore = options.tokenStore ?? (options.storage !== undefined ? new KeyValueTokenStore(storage) : new InMemoryTokenStore());
  const session = new SessionManager(tokenStore);
  const transport = options.transport ?? new FetchHttpTransport();
  const api = new HttpApiClient(() => currentApiUrl, transport, session);

  const presenters = createPresenterRegistry();
  const inputs = createInputRegistry();
  const progressRepository = new AsyncStorageProgressRepository(storage);
  const saveProgress = resilient(new SaveProgressUseCase(progressRepository, gameId => catalog.progress(gameId)), 'SaveProgress', deps);
  const getProgress = resilient(new GetGameProgressUseCase(progressRepository, catalog), 'GetGameProgress', deps);

  const syncProgress = authorized(new SyncProgressUseCase(progressRepository, api), session, 'SyncProgress', deps);
  const submitScore = authorized(new SubmitLeaderboardScoreUseCase(api), session, 'SubmitLeaderboardScore', deps);
  const getLeaderboard = resilient(new GetLeaderboardUseCase(api), 'GetLeaderboard', deps, { attempts: 2, baseDelayMs: 200 });

  const localRecordResult = traced(new RecordGameResultUseCase(sessions, catalog, saveProgress), 'RecordGameResult', deps);
  const recordResult: IUseCase<SessionInput, ProgressSnapshot | undefined> = {
    async execute(input) {
      const saved = await localRecordResult.execute(input);
      if (saved !== undefined && session.isAuthenticated()) {
        await Promise.allSettled([
          syncProgress.execute({ gameId: saved.gameId }),
          submitScore.execute({
            gameId: saved.gameId,
            ...(saved.levelId !== undefined ? { levelId: saved.levelId } : {}),
            score: saved.score,
          }),
        ]);
      }
      return saved;
    },
  };

  const game = {
    startGame: traced(new StartGameUseCase(catalog, sessions, clock, ids), 'StartGame', deps),
    applyMove: traced(new ApplyMoveUseCase(sessions), 'ApplyMove', deps),
    undoMove: traced(new UndoMoveUseCase(sessions), 'UndoMove', deps),
    redoMove: traced(new RedoMoveUseCase(sessions), 'RedoMove', deps),
    recordResult,
  };

  const levelRepository = options.levels ?? new CachedRemoteLevelRepository(new BundledLevelRepository(), api, storage);

  const syncAllGames = async (): Promise<boolean> => {
    const results = await Promise.allSettled(catalog.ids().map(gameId => syncProgress.execute({ gameId })));
    return results.every(result => result.status === 'fulfilled');
  };

  const refreshRemoteLevels = async (): Promise<Readonly<Record<string, readonly LevelDefinition<unknown>[]>>> => {
    const entries = await Promise.all(
      catalog.ids().map(async gameId => {
        const list =
          levelRepository instanceof CachedRemoteLevelRepository
            ? await levelRepository.refresh(gameId)
            : await levelRepository.list(gameId);
        return [gameId, list] as const;
      }),
    );
    return Object.fromEntries(entries);
  };

  const completeAuth = async (
    email: string,
    password: string,
    mode: 'login' | 'register',
    username?: string,
  ): Promise<RemoteUser> => {
    const auth =
      mode === 'login'
        ? await api.login(email, password)
        : await api.register(email, password, username);
    const displayName = auth.user.username ?? username?.trim() ?? deriveDisplayName(auth.user.email);
    await session.setToken(auth.accessToken);
    await storage.setItem(AUTH_EMAIL_KEY, auth.user.email);
    await storage.setItem(AUTH_USERNAME_KEY, displayName);
    await Promise.allSettled([syncAllGames(), refreshRemoteLevels()]);
    return { ...auth.user, username: displayName };
  };

  const restoreAccount = async (): Promise<{
    readonly email?: string;
    readonly username?: string;
    readonly apiUrl: string;
  }> => {
    await session.restore();
    const savedUrl = await storage.getItem(API_URL_KEY);
    if (savedUrl !== null && savedUrl.trim().length > 0) {
      currentApiUrl = savedUrl.trim().replace(/\/+$/, '');
    }
    const savedEmail = session.isAuthenticated() ? ((await storage.getItem(AUTH_EMAIL_KEY)) ?? undefined) : undefined;
    const savedUsername = session.isAuthenticated()
      ? ((await storage.getItem(AUTH_USERNAME_KEY)) ?? (savedEmail !== undefined ? deriveDisplayName(savedEmail) : undefined))
      : undefined;
    return {
      ...(savedEmail !== undefined ? { email: savedEmail } : {}),
      ...(savedUsername !== undefined ? { username: savedUsername } : {}),
      apiUrl: currentApiUrl,
    };
  };

  const logout = async (): Promise<void> => {
    await session.clear();
    await storage.removeItem(AUTH_EMAIL_KEY);
    await storage.removeItem(AUTH_USERNAME_KEY);
  };

  const getApiUrl = (): string => currentApiUrl;

  const setApiUrl = async (url: string): Promise<string> => {
    const normalized = url.trim().replace(/\/+$/, '');
    currentApiUrl = normalized.length > 0 ? normalized : defaultApiUrl;
    await storage.setItem(API_URL_KEY, currentApiUrl);
    return currentApiUrl;
  };

  return {
    catalog,
    presenters,
    inputs,
    /** Offline-first levels per game (cached remote levels with bundled fallback). */
    levels: levelRepository,
    metrics,
    session,
    api,
    ...game,
    saveProgress,
    getProgress,
    syncProgress,
    submitScore,
    getLeaderboard,
    restoreAccount,
    login: (email: string, password: string) => completeAuth(email, password, 'login'),
    register: (email: string, password: string, username?: string) => completeAuth(email, password, 'register', username),
    logout,
    syncAllGames,
    refreshRemoteLevels,
    getApiUrl,
    setApiUrl,
    /** One ViewModel per open game screen (UI-04); `onEvents` feeds the audio observer. */
    createGameSession: (onEvents?: GameEventSink) => new GameSessionViewModel(game, presenters, inputs, onEvents),
  };
};

export type Container = ReturnType<typeof createContainer>;
