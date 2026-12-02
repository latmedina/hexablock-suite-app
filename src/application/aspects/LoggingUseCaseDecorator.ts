import type { ILogger, IClock } from '../ports';
import type { IUseCase } from '../use-cases/IUseCase';

const SECRET = /token|password|secret|email|authorization/i;

/** Shallow, redacted summary: never logs credentials or personal data (assignment 7.3). */
export const summarize = (value: unknown): unknown => {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return `[${value.length} items]`;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([k, v]) => [
      k,
      SECRET.test(k) ? '***' : v !== null && typeof v === 'object' ? (Array.isArray(v) ? `[${v.length} items]` : '{…}') : v,
    ]),
  );
};

/**
 * Aspect: logging and tracing. Records input, output and duration of ANY use case without a
 * single logger call inside the use case (Decorator; OCP + DIP). Wrapping ApplyMoveUseCase logs
 * every move of the four variants.
 */
export class LoggingUseCaseDecorator<TIn, TOut> implements IUseCase<TIn, TOut> {
  constructor(
    private readonly inner: IUseCase<TIn, TOut>,
    private readonly name: string,
    private readonly logger: ILogger,
    private readonly clock: IClock,
  ) {}

  async execute(input: TIn): Promise<TOut> {
    const started = this.clock.now();
    this.logger.info(`→ ${this.name}`, { input: summarize(input) });
    try {
      const output = await this.inner.execute(input);
      this.logger.info(`← ${this.name}`, { ms: this.clock.now() - started, output: summarize(output) });
      return output;
    } catch (error) {
      this.logger.error(`✗ ${this.name} after ${this.clock.now() - started} ms`, error);
      throw error;
    }
  }
}
