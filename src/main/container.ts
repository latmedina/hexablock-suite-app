import { HttpApiClient } from '../adapters/http/HttpApiClient';
import { AsyncStorageProgressRepository } from '../adapters/repositories/AsyncStorageProgressRepository';
import { CachedRemoteLevelRepository } from '../adapters/repositories/CachedRemoteLevelRepository';
import { InMemoryGameSessions } from '../adapters/repositories/InMemoryGameSessions';
import { SessionManager } from '../adapters/session/SessionManager';
import { GameSessionViewModel, type GameEventSink } from '../adapters/viewmodels/GameSessionViewModel';
import { ApplicationError } from '../application/ApplicationError';
import type {
  IClock,
  IHttpTransport,
  IIdGenerator,
  IKeyValueStorage,
  ILevelRepository,
  ILogger,
  ITokenStore,
  IVariantCatalog,
  LevelRecord,
  RemoteUser,
} from '../application/ports';
import type { IDelay } from '../application/ports/aspects';
import {
  AUTH_EMAIL_KEY,
  AUTH_USERNAME_KEY,
  ListLevelsUseCase,
  LoginUseCase,
  RefreshRemoteLevelsUseCase,
  RegisterUseCase,
  deriveDisplayName,
} from '../application/use-cases/auth/AuthUseCases';
import {
  ApplyMoveUseCase,
  RedoMoveUseCase,
  StartGameUseCase,
  UndoMoveUseCase,
} from '../application/use-cases/game/GameUseCases';
import { GetGameProgressUseCase, type GameProgress } from '../application/use-cases/progress/GetGameProgressUseCase';
import { RecordGameResultUseCase } from '../application/use-cases/progress/RecordGameResultUseCase';
import { SaveProgressUseCase } from '../application/use-cases/progress/SaveProgressUseCase';
import {
  GetLeaderboardUseCase,
  SubmitLeaderboardScoreUseCase,
  SyncProgressUseCase,
} from '../application/use-cases/sync/SyncProgressUseCase';
import { SyncResultUseCaseDecorator } from '../application/use-cases/sync/SyncResultUseCaseDecorator';
import type { LevelDefinition } from '../domain/IVariantFactory';
import { FetchHttpTransport } from '../infrastructure/http/FetchHttpTransport';
import { InMemoryTokenStore, KeyValueTokenStore } from '../infrastructure/http/SecureTokenStore';
import { BundledLevelRepository } from '../infrastructure/levels/BundledLevelRepository';
import { ConsoleLogger } from '../infrastructure/logging/ConsoleLogger';
import { InMemoryMetrics } from '../infrastructure/metrics/InMemoryMetrics';
import { InMemoryKeyValueStorage } from '../infrastructure/storage/InMemoryKeyValueStorage';
import { SystemClock } from '../infrastructure/time/SystemClock';
import { authorized, realDelay, resilient, traced, type AspectDeps } from './aspects';
import { createInputRegistry, createPresenterRegistry, createVariantRegistry } from './variants';

const API_URL_KEY = 'hexablock.api.url.v1';

const DEFAULT_PUBLIC_API_URL = 'https://hexablock-suite-api.onrender.com';

const resolveDefaultApiUrl = (): string => {
  const envUrl = typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_API_URL : undefined;
  return envUrl !== undefined && envUrl.trim().length > 0 ? envUrl.trim().replace(/\/+$/, '') : DEFAULT_PUBLIC_API_URL;
};

export type ContainerLevelsMap = Readonly<Record<string, readonly LevelRecord<unknown>[]>>;
export type ContainerGameProgress = GameProgress;

/** Translates application/network errors into i18n keys at the Composition Root boundary. */
export const toErrorKey = (error: unknown): string =>
  error instanceof ApplicationError ? error.code : 'api.networkError';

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
  /** REST API base URL (defaults to EXPO_PUBLIC_API_URL or the deployed Render API). */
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

  const recordResult = new SyncResultUseCaseDecorator(
    traced(new RecordGameResultUseCase(sessions, catalog, saveProgress), 'RecordGameResult', deps),
    session,
    syncProgress,
    submitScore,
  );

  const game = {
    startGame: traced(new StartGameUseCase(catalog, sessions, clock, ids), 'StartGame', deps),
    applyMove: traced(new ApplyMoveUseCase(sessions), 'ApplyMove', deps),
    undoMove: traced(new UndoMoveUseCase(sessions), 'UndoMove', deps),
    redoMove: traced(new RedoMoveUseCase(sessions), 'RedoMove', deps),
    recordResult,
  };

  const levelRepository = options.levels ?? new CachedRemoteLevelRepository(new BundledLevelRepository(), api, storage);

  const listLevelsUseCase = traced(new ListLevelsUseCase(catalog, levelRepository), 'ListLevels', deps);
  const refreshRemoteLevelsUseCase = resilient(
    new RefreshRemoteLevelsUseCase(catalog, levelRepository),
    'RefreshRemoteLevels',
    deps,
    { attempts: 2, baseDelayMs: 200 },
  );
  const loginUseCase = traced(
    new LoginUseCase(api, session, storage, catalog, syncProgress, refreshRemoteLevelsUseCase),
    'Login',
    deps,
  );
  const registerUseCase = traced(
    new RegisterUseCase(api, session, storage, catalog, syncProgress, refreshRemoteLevelsUseCase),
    'Register',
    deps,
  );

  const syncAllGames = async (): Promise<boolean> => {
    const results = await Promise.allSettled(catalog.ids().map(gameId => syncProgress.execute({ gameId })));
    return results.every(result => result.status === 'fulfilled');
  };

  const listLevels = (): Promise<ContainerLevelsMap> => listLevelsUseCase.execute({});

  const refreshRemoteLevels = (): Promise<ContainerLevelsMap> => refreshRemoteLevelsUseCase.execute({});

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
    loginUseCase,
    registerUseCase,
    listLevelsUseCase,
    refreshRemoteLevelsUseCase,
    restoreAccount,
    login: (email: string, password: string): Promise<RemoteUser> =>
      loginUseCase.execute({ email, password }),
    register: (email: string, password: string, username?: string): Promise<RemoteUser> =>
      registerUseCase.execute({
        email,
        password,
        ...(username !== undefined ? { username } : {}),
      }),
    logout,
    syncAllGames,
    listLevels,
    refreshRemoteLevels,
    getApiUrl,
    setApiUrl,
    /** One ViewModel per open game screen (UI-04); `onEvents` feeds the audio observer. */
    createGameSession: (onEvents?: GameEventSink) => new GameSessionViewModel(game, presenters, inputs, onEvents),
  };
};

export type Container = ReturnType<typeof createContainer>;
