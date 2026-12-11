import { AsyncStorageProgressRepository } from '../adapters/repositories/AsyncStorageProgressRepository';
import { GameSessionViewModel, type GameEventSink } from '../adapters/viewmodels/GameSessionViewModel';
import type { IKeyValueStorage } from '../application/ports/storage';
import { GetGameProgressUseCase } from '../application/use-cases/progress/GetGameProgressUseCase';
import { RecordGameResultUseCase } from '../application/use-cases/progress/RecordGameResultUseCase';
import { SaveProgressUseCase } from '../application/use-cases/progress/SaveProgressUseCase';
import { InMemoryKeyValueStorage } from '../infrastructure/storage/InMemoryKeyValueStorage';
import { InMemoryGameSessions } from '../adapters/repositories/InMemoryGameSessions';
import type { IClock, IIdGenerator, ILevelRepository, ILogger, IVariantCatalog } from '../application/ports';
import type { IDelay } from '../application/ports/aspects';
import {
  ApplyMoveUseCase,
  RedoMoveUseCase,
  StartGameUseCase,
  UndoMoveUseCase,
} from '../application/use-cases/game/GameUseCases';
import type { LevelDefinition } from '../domain/IVariantFactory';
import { BundledLevelRepository } from '../infrastructure/levels/BundledLevelRepository';
import { ConsoleLogger } from '../infrastructure/logging/ConsoleLogger';
import { InMemoryMetrics } from '../infrastructure/metrics/InMemoryMetrics';
import { SystemClock } from '../infrastructure/time/SystemClock';
import { resilient, realDelay, traced, type AspectDeps } from './aspects';
import { createInputRegistry, createPresenterRegistry, createVariantRegistry } from './variants';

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
}

export const createContainer = (options: ContainerOptions = {}) => {
  const catalog = options.catalog ?? createVariantRegistry();
  const clock = options.clock ?? new SystemClock();
  let counter = 0;
  const ids = options.ids ?? { next: () => `s${clock.now().toString(36)}-${(counter++).toString(36)}` };
  const sessions = new InMemoryGameSessions();
  const metrics = new InMemoryMetrics();
  const deps: AspectDeps = { logger: options.logger ?? new ConsoleLogger(), clock, metrics, delay: options.delay ?? realDelay };

  const presenters = createPresenterRegistry();
  const inputs = createInputRegistry();
  const progressRepository = new AsyncStorageProgressRepository(options.storage ?? new InMemoryKeyValueStorage());
  const saveProgress = resilient(new SaveProgressUseCase(progressRepository, gameId => catalog.progress(gameId)), 'SaveProgress', deps);
  const getProgress = resilient(new GetGameProgressUseCase(progressRepository, catalog), 'GetGameProgress', deps);
  const game = {
    startGame: traced(new StartGameUseCase(catalog, sessions, clock, ids), 'StartGame', deps),
    applyMove: traced(new ApplyMoveUseCase(sessions), 'ApplyMove', deps),
    undoMove: traced(new UndoMoveUseCase(sessions), 'UndoMove', deps),
    redoMove: traced(new RedoMoveUseCase(sessions), 'RedoMove', deps),
    recordResult: traced(new RecordGameResultUseCase(sessions, catalog, saveProgress), 'RecordGameResult', deps),
  };

  return {
    catalog,
    presenters,
    inputs,
    /** Bundled levels per game; a game with none is played endless. */
    levels: options.levels ?? new BundledLevelRepository(),
    metrics,
    ...game,
    saveProgress,
    getProgress,
    /** One ViewModel per open game screen (UI-04); `onEvents` feeds the audio observer. */
    createGameSession: (onEvents?: GameEventSink) => new GameSessionViewModel(game, presenters, inputs, onEvents),
  };
};

export type Container = ReturnType<typeof createContainer>;
