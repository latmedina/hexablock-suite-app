import { InMemoryGameSessions } from '../adapters/repositories/InMemoryGameSessions';
import type { IClock, IIdGenerator, ILogger, IVariantCatalog } from '../application/ports';
import type { IDelay } from '../application/ports/aspects';
import {
  ApplyMoveUseCase,
  RedoMoveUseCase,
  StartGameUseCase,
  UndoMoveUseCase,
} from '../application/use-cases/game/GameUseCases';
import { ConsoleLogger } from '../infrastructure/logging/ConsoleLogger';
import { InMemoryMetrics } from '../infrastructure/metrics/InMemoryMetrics';
import { SystemClock } from '../infrastructure/time/SystemClock';
import { realDelay, traced, type AspectDeps } from './aspects';
import { createPresenterRegistry, createVariantRegistry } from './variants';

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
}

export const createContainer = (options: ContainerOptions = {}) => {
  const catalog = options.catalog ?? createVariantRegistry();
  const clock = options.clock ?? new SystemClock();
  let counter = 0;
  const ids = options.ids ?? { next: () => `s${clock.now().toString(36)}-${(counter++).toString(36)}` };
  const sessions = new InMemoryGameSessions();
  const metrics = new InMemoryMetrics();
  const deps: AspectDeps = { logger: options.logger ?? new ConsoleLogger(), clock, metrics, delay: options.delay ?? realDelay };

  return {
    catalog,
    presenters: createPresenterRegistry(),
    metrics,
    startGame: traced(new StartGameUseCase(catalog, sessions, clock, ids), 'StartGame', deps),
    applyMove: traced(new ApplyMoveUseCase(sessions), 'ApplyMove', deps),
    undoMove: traced(new UndoMoveUseCase(sessions), 'UndoMove', deps),
    redoMove: traced(new RedoMoveUseCase(sessions), 'RedoMove', deps),
  };
};

export type Container = ReturnType<typeof createContainer>;
