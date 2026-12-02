import { InMemoryGameSessions } from '../adapters/repositories/InMemoryGameSessions';
import type { IClock, IIdGenerator, IVariantCatalog } from '../application/ports';
import {
  ApplyMoveUseCase,
  RedoMoveUseCase,
  StartGameUseCase,
  UndoMoveUseCase,
} from '../application/use-cases/game/GameUseCases';
import { SystemClock } from '../infrastructure/time/SystemClock';
import { createVariantRegistry } from './variants';

/**
 * Composition root: the only place that knows concrete classes. Aspects (AOP-01) wrap the use
 * cases here, so no use case ever calls a logger or a timer.
 */
export interface ContainerOptions {
  readonly catalog?: IVariantCatalog;
  readonly clock?: IClock;
  readonly ids?: IIdGenerator;
}

export const createContainer = (options: ContainerOptions = {}) => {
  const catalog = options.catalog ?? createVariantRegistry();
  const clock = options.clock ?? new SystemClock();
  let counter = 0;
  const ids = options.ids ?? { next: () => `s${clock.now().toString(36)}-${(counter++).toString(36)}` };
  const sessions = new InMemoryGameSessions();

  return {
    catalog,
    startGame: new StartGameUseCase(catalog, sessions, clock, ids),
    applyMove: new ApplyMoveUseCase(sessions),
    undoMove: new UndoMoveUseCase(sessions),
    redoMove: new RedoMoveUseCase(sessions),
  };
};

export type Container = ReturnType<typeof createContainer>;
