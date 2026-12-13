import {
  AuthorizationUseCaseDecorator,
  LoggingUseCaseDecorator,
  ProfilingUseCaseDecorator,
  RetryUseCaseDecorator,
  summarize,
  type RetryOptions,
} from '../../../src/application/aspects';
import { ApplicationError } from '../../../src/application/ApplicationError';
import type { ILogger, ISession } from '../../../src/application/ports';
import type { IUseCase } from '../../../src/application/use-cases/IUseCase';
import type { SampleCommand } from '../mothers/AspectMother';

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

type ErrorConstructor = new (...args: never[]) => Error;

/**
 * Layer 2 — Testing API (Fluent Builder) for App AOP Decorators.
 * Confines structural coupling (clocks, loggers, metrics, delays, sessions, SUTs, and assertions).
 */
export class AspectsTestAPI {
  private readonly clock = new FakeClock();
  private readonly logger = new SpyLogger();
  private readonly metricsRecords: [string, number, boolean][] = [];
  private readonly waits: number[] = [];
  private authenticated = false;
  private tokenValue: string | undefined;
  private innerCalls = 0;
  private innerFailures = 0;
  private innerError: Error = new Error('network down');
  private sut?: IUseCase<SampleCommand, string>;
  private lastOutput?: string;
  private lastSummary?: unknown;
  private lastError?: unknown;

  private readonly sessionDouble: ISession = {
    isAuthenticated: () => this.authenticated,
    token: () => this.tokenValue,
  };

  private createInner(): IUseCase<SampleCommand, string> {
    return {
      execute: async (input) => {
        this.innerCalls += 1;
        this.clock.t += 5;
        if (this.innerCalls <= this.innerFailures) {
          throw this.innerError;
        }
        return `ok-${input.id}`;
      },
    };
  }

  givenFlakyInner(failures: number, error: Error = new Error('network down')): this {
    this.innerFailures = failures;
    this.innerError = error;
    return this;
  }

  givenAuthenticatedSession(token = 'jwt-token'): this {
    this.authenticated = true;
    this.tokenValue = token;
    return this;
  }

  givenUnauthenticatedSession(): this {
    this.authenticated = false;
    this.tokenValue = undefined;
    return this;
  }

  givenLoggedUseCase(name: string): this {
    this.sut = new LoggingUseCaseDecorator(
      this.createInner(),
      name,
      this.logger,
      this.clock,
    );
    return this;
  }

  givenProfiledUseCase(name: string): this {
    this.sut = new ProfilingUseCaseDecorator(
      this.createInner(),
      name,
      this.clock,
      { record: (n, ms, ok) => void this.metricsRecords.push([n, ms, ok]) },
    );
    return this;
  }

  givenRetriedUseCase(options: RetryOptions): this {
    this.sut = new RetryUseCaseDecorator(this.createInner(), options, {
      wait: async (ms: number) => void this.waits.push(ms),
    });
    return this;
  }

  givenAuthorizedUseCase(): this {
    this.sut = new AuthorizationUseCaseDecorator(
      this.createInner(),
      this.sessionDouble,
    );
    return this;
  }

  givenStackedAspects(name: string, options: RetryOptions): this {
    const retried = new RetryUseCaseDecorator(this.createInner(), options, {
      wait: async (ms: number) => void this.waits.push(ms),
    });
    const profiled = new ProfilingUseCaseDecorator(retried, name, this.clock, {
      record: (n, ms, ok) => void this.metricsRecords.push([n, ms, ok]),
    });
    this.sut = new LoggingUseCaseDecorator(profiled, name, this.logger, this.clock);
    return this;
  }

  /** S-T-A-S nesting order: Authorization -> Logging -> Profiling -> Retry -> UseCase. */
  givenStasProtectedStack(name: string, options: RetryOptions): this {
    this.givenStackedAspects(name, options);
    this.sut = new AuthorizationUseCaseDecorator(this.sut!, this.sessionDouble);
    return this;
  }

  async whenExecutedWith(command: SampleCommand): Promise<this> {
    this.lastOutput = undefined;
    this.lastError = undefined;
    try {
      this.lastOutput = await this.sut!.execute(command);
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  whenSummarizing(payload: Record<string, unknown>): this {
    this.lastSummary = summarize(payload);
    return this;
  }

  thenOutputShouldBe(expected: string): this {
    expect(this.lastError).toBeUndefined();
    expect(this.lastOutput).toBe(expected);
    return this;
  }

  thenInfoLogsShouldBe(
    expectedMessages: readonly string[],
    expectedSecondPayload?: unknown,
  ): this {
    expect(this.logger.infos.map(([message]) => message)).toEqual(
      expectedMessages,
    );
    if (expectedSecondPayload !== undefined) {
      expect(this.logger.infos[1]?.[1]).toEqual(expectedSecondPayload);
    }
    return this;
  }

  thenErrorLogsShouldBe(expectedErrors: readonly string[]): this {
    expect(this.logger.errors).toEqual(expectedErrors);
    return this;
  }

  thenNoLogsOrMetricsShouldBeRecorded(): this {
    expect(this.logger.infos).toHaveLength(0);
    expect(this.logger.errors).toHaveLength(0);
    expect(this.metricsRecords).toHaveLength(0);
    return this;
  }

  thenSummaryShouldEqual(expected: Record<string, unknown>): this {
    expect(this.lastSummary).toEqual(expected);
    return this;
  }

  thenMetricsShouldMatch(
    expected: readonly [string, number, boolean][],
  ): this {
    expect(this.metricsRecords).toEqual(expected);
    return this;
  }

  thenMetricNamesShouldBe(expectedNames: readonly string[]): this {
    expect(this.metricsRecords.map(([name]) => name)).toEqual(expectedNames);
    return this;
  }

  thenInnerCallCountShouldBe(expected: number): this {
    expect(this.innerCalls).toBe(expected);
    return this;
  }

  thenBackoffWaitsShouldBe(expectedWaits: readonly number[]): this {
    expect(this.waits).toEqual(expectedWaits);
    return this;
  }

  thenItShouldFailWith(errorClass: ErrorConstructor): this {
    expect(this.lastError).toBeInstanceOf(errorClass);
    return this;
  }

  thenItShouldFailWithAppCode(code: string): this {
    expect(this.lastError).toBeInstanceOf(ApplicationError);
    expect((this.lastError as ApplicationError).code).toBe(code);
    return this;
  }
}
