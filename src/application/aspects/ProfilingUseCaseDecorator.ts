import type { IClock } from '../ports';
import type { IMetrics } from '../ports/aspects';
import type { IUseCase } from '../use-cases/IUseCase';

/**
 * Aspect: performance metrics. Measures every call (e.g. the Hexa Sort cascade inside
 * ApplyMove, or level loading) without instrumenting the use case by hand.
 */
export class ProfilingUseCaseDecorator<TIn, TOut> implements IUseCase<TIn, TOut> {
  constructor(
    private readonly inner: IUseCase<TIn, TOut>,
    private readonly name: string,
    private readonly clock: IClock,
    private readonly metrics: IMetrics,
  ) {}

  async execute(input: TIn): Promise<TOut> {
    const started = this.clock.now();
    try {
      const output = await this.inner.execute(input);
      this.metrics.record(this.name, this.clock.now() - started, true);
      return output;
    } catch (error) {
      this.metrics.record(this.name, this.clock.now() - started, false);
      throw error;
    }
  }
}
