import type { IDelay } from '../ports/aspects';
import type { IUseCase } from '../use-cases/IUseCase';

export interface RetryOptions {
  /** Total tries, first one included. */
  readonly attempts: number;
  /** Wait before the 2nd try; doubles on each further try. */
  readonly baseDelayMs: number;
  /** Which errors deserve another try. Default: unexpected ones (no `code`, e.g. a network failure). */
  readonly isRetryable?: (error: unknown) => boolean;
}

const unexpected = (error: unknown): boolean => !(error instanceof Error && 'code' in error);

/**
 * Aspect: centralised error handling with retry and exponential backoff for network or
 * persistence failures (SaveProgress, SyncLeaderboard). Expected errors (ApplicationError,
 * which carries a `code`) are rethrown at once. The use case never knows it is retried.
 */
export class RetryUseCaseDecorator<TIn, TOut> implements IUseCase<TIn, TOut> {
  constructor(
    private readonly inner: IUseCase<TIn, TOut>,
    private readonly options: RetryOptions,
    private readonly delay: IDelay,
  ) {
    if (!Number.isSafeInteger(options.attempts) || options.attempts < 1) throw new RangeError('attempts must be ≥ 1');
  }

  async execute(input: TIn): Promise<TOut> {
    const retryable = this.options.isRetryable ?? unexpected;
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.inner.execute(input);
      } catch (error) {
        if (attempt >= this.options.attempts || !retryable(error)) throw error;
        await this.delay.wait(this.options.baseDelayMs * 2 ** (attempt - 1));
      }
    }
  }
}
