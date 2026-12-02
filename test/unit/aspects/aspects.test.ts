import {
  LoggingUseCaseDecorator,
  ProfilingUseCaseDecorator,
  RetryUseCaseDecorator,
  summarize,
} from '../../../src/application/aspects';
import type { ILogger } from '../../../src/application/ports';
import type { IUseCase } from '../../../src/application/use-cases/IUseCase';

class FakeClock {
  t = 0;
  now = () => this.t;
}
class SpyLogger implements ILogger {
  readonly infos: [string, unknown][] = [];
  readonly errors: string[] = [];
  info(message: string, data?: unknown) {
    this.infos.push([message, data]);
  }
  error(message: string) {
    this.errors.push(message);
  }
}
class Expected extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}
/** Fails `failures` times with `error`, then answers. Advances the clock by 5 ms per call. */
const flaky = (clock: FakeClock, failures: number, error: Error = new Error('network down')) => {
  let calls = 0;
  const useCase: IUseCase<{ id: number }, string> & { calls: () => number } = {
    calls: () => calls,
    execute: async input => {
      calls++;
      clock.t += 5;
      if (calls <= failures) throw error;
      return `ok-${input.id}`;
    },
  };
  return useCase;
};
const noDelay = () => {
  const waits: number[] = [];
  return { waits, wait: async (ms: number) => void waits.push(ms) };
};

describe('aspects over IUseCase', () => {
  it('should_log_input_output_and_duration_when_wrapped_use_case_succeeds', async () => {
    // Arrange
    const clock = new FakeClock();
    const logger = new SpyLogger();
    const useCase = new LoggingUseCaseDecorator(flaky(clock, 0), 'ApplyMove', logger, clock);

    // Act
    const out = await useCase.execute({ id: 7 });

    // Assert
    expect(out).toBe('ok-7');
    expect(logger.infos.map(([m]) => m)).toEqual(['→ ApplyMove', '← ApplyMove']);
    expect(logger.infos[1]![1]).toEqual({ ms: 5, output: 'ok-7' });
  });

  it('should_log_and_rethrow_when_wrapped_use_case_fails', async () => {
    // Arrange
    const clock = new FakeClock();
    const logger = new SpyLogger();
    const useCase = new LoggingUseCaseDecorator(flaky(clock, 1), 'SaveProgress', logger, clock);
    let caught: unknown;

    // Act
    try {
      await useCase.execute({ id: 1 });
    } catch (e) {
      caught = e;
    }

    // Assert
    expect(caught instanceof Error).toBe(true);
    expect(logger.errors).toEqual(['✗ SaveProgress after 5 ms']);
  });

  it('should_hide_credentials_when_input_is_summarized', () => {
    // Arrange
    const input = { email: 'a@b.c', password: 'x', token: 'jwt', gameId: 'hexa-fit', board: { q: 1 } };

    // Act
    const summary = summarize(input);

    // Assert
    expect(summary).toEqual({ email: '***', password: '***', token: '***', gameId: 'hexa-fit', board: '{…}' });
  });

  it('should_record_duration_and_success_when_profiling_a_call', async () => {
    // Arrange
    const clock = new FakeClock();
    const records: [string, number, boolean][] = [];
    const useCase = new ProfilingUseCaseDecorator(flaky(clock, 0), 'StartGame', clock, { record: (n, ms, ok) => void records.push([n, ms, ok]) });

    // Act
    await useCase.execute({ id: 1 });

    // Assert
    expect(records).toEqual([['StartGame', 5, true]]);
  });

  it('should_retry_with_exponential_backoff_when_failure_is_unexpected', async () => {
    // Arrange
    const clock = new FakeClock();
    const inner = flaky(clock, 2);
    const delay = noDelay();
    const useCase = new RetryUseCaseDecorator(inner, { attempts: 3, baseDelayMs: 100 }, delay);

    // Act
    const out = await useCase.execute({ id: 3 });

    // Assert
    expect(out).toBe('ok-3');
    expect(inner.calls()).toBe(3);
    expect(delay.waits).toEqual([100, 200]);
  });

  it('should_not_retry_when_error_is_expected', async () => {
    // Arrange
    const clock = new FakeClock();
    const inner = flaky(clock, 5, new Expected('session.notFound'));
    const useCase = new RetryUseCaseDecorator(inner, { attempts: 3, baseDelayMs: 100 }, noDelay());
    let caught: unknown;

    // Act
    try {
      await useCase.execute({ id: 1 });
    } catch (e) {
      caught = e;
    }

    // Assert
    expect(caught instanceof Expected).toBe(true);
    expect(inner.calls()).toBe(1);
  });

  it('should_give_up_after_last_attempt_when_failure_persists', async () => {
    // Arrange
    const clock = new FakeClock();
    const inner = flaky(clock, 10);
    const useCase = new RetryUseCaseDecorator(inner, { attempts: 2, baseDelayMs: 10 }, noDelay());
    let caught: unknown;

    // Act
    try {
      await useCase.execute({ id: 1 });
    } catch (e) {
      caught = e;
    }

    // Assert
    expect(caught instanceof Error).toBe(true);
    expect(inner.calls()).toBe(2);
  });

  it('should_stack_aspects_in_any_order_when_composed', async () => {
    // Arrange
    const clock = new FakeClock();
    const logger = new SpyLogger();
    const records: string[] = [];
    const inner = flaky(clock, 1);
    const composed = new LoggingUseCaseDecorator(
      new ProfilingUseCaseDecorator(new RetryUseCaseDecorator(inner, { attempts: 2, baseDelayMs: 1 }, noDelay()), 'Sync', clock, { record: n => void records.push(n) }),
      'Sync',
      logger,
      clock,
    );

    // Act
    const out = await composed.execute({ id: 9 });

    // Assert
    expect(out).toBe('ok-9');
    expect(records).toEqual(['Sync']);
    expect(logger.errors).toHaveLength(0);
  });
});
