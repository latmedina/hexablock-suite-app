import type { RetryOptions } from '../../../src/application/aspects/RetryUseCaseDecorator';

export interface SampleCommand {
  readonly id: number;
}

export class ExpectedAppError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

/**
 * Layer 3 — Object Mother for App AOP aspect test inputs and policies.
 * Static factories returning fresh values on every call.
 */
export class AspectMother {
  static command(id = 1): SampleCommand {
    return { id };
  }

  static sensitivePayload(): Record<string, unknown> {
    return {
      email: 'a@b.c',
      password: 'x',
      token: 'jwt',
      gameId: 'hexa-fit',
      board: { q: 1 },
    };
  }

  static unexpectedNetworkError(): Error {
    return new Error('network down');
  }

  static expectedSessionError(): ExpectedAppError {
    return new ExpectedAppError('session.notFound');
  }

  static retryPolicy(attempts = 3, baseDelayMs = 100): RetryOptions {
    return { attempts, baseDelayMs };
  }
}
