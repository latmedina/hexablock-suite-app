import { ApplicationError } from '../ApplicationError';
import type { ISession } from '../ports';
import type { IUseCase } from '../use-cases/IUseCase';

/**
 * AOP authorization aspect (Decorator over IUseCase):
 * guards any use case that requires an authenticated JWT session without
 * coupling the use case itself to authentication checks.
 */
export class AuthorizationUseCaseDecorator<TInput, TOutput>
  implements IUseCase<TInput, TOutput>
{
  constructor(
    private readonly inner: IUseCase<TInput, TOutput>,
    private readonly session: ISession,
  ) {}

  execute(input: TInput): Promise<TOutput> {
    if (!this.session.isAuthenticated() || !this.session.token()) {
      return Promise.reject(new ApplicationError('auth.required'));
    }
    return this.inner.execute(input);
  }
}
