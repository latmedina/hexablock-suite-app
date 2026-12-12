import { AuthorizationUseCaseDecorator } from '../application/aspects/AuthorizationUseCaseDecorator';
import { LoggingUseCaseDecorator } from '../application/aspects/LoggingUseCaseDecorator';
import { ProfilingUseCaseDecorator } from '../application/aspects/ProfilingUseCaseDecorator';
import { RetryUseCaseDecorator, type RetryOptions } from '../application/aspects/RetryUseCaseDecorator';
import type { IClock, ILogger, ISession } from '../application/ports';
import type { IDelay, IMetrics } from '../application/ports/aspects';
import type { IUseCase } from '../application/use-cases/IUseCase';

export interface AspectDeps {
  readonly logger: ILogger;
  readonly clock: IClock;
  readonly metrics: IMetrics;
  readonly delay: IDelay;
}

/** Logging around profiling around the use case: every call is traced and timed. */
export const traced = <TIn, TOut>(useCase: IUseCase<TIn, TOut>, name: string, deps: AspectDeps): IUseCase<TIn, TOut> =>
  new LoggingUseCaseDecorator(new ProfilingUseCaseDecorator(useCase, name, deps.clock, deps.metrics), name, deps.logger, deps.clock);

/** traced + retry with backoff: for use cases that touch the network or storage (SaveProgress, Sync). */
export const resilient = <TIn, TOut>(
  useCase: IUseCase<TIn, TOut>,
  name: string,
  deps: AspectDeps,
  retry: RetryOptions = { attempts: 3, baseDelayMs: 300 },
): IUseCase<TIn, TOut> => traced(new RetryUseCaseDecorator(useCase, retry, deps.delay), name, deps);

/** traced + authorization guard + retry: for authenticated API use cases (SyncProgress, SubmitScore). */
export const authorized = <TIn, TOut>(
  useCase: IUseCase<TIn, TOut>,
  session: ISession,
  name: string,
  deps: AspectDeps,
  retry: RetryOptions = { attempts: 2, baseDelayMs: 200 },
): IUseCase<TIn, TOut> =>
  traced(new AuthorizationUseCaseDecorator(new RetryUseCaseDecorator(useCase, retry, deps.delay), session), name, deps);

export const realDelay: IDelay = { wait: ms => new Promise(resolve => setTimeout(resolve, ms)) };
