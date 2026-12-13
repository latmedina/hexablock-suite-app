import type { ProgressSnapshot } from '../../../domain/scoring/IProgressModel';
import type { ISession, SubmitScoreRequest } from '../../ports';
import type { IUseCase } from '../IUseCase';
import type { SyncProgressInput } from './SyncProgressUseCase';

/**
 * Application-layer Decorator over any use case yielding a ProgressSnapshot:
 * when a result is recorded and the player has an active JWT session, triggers best-effort
 * cloud progress sync and leaderboard submission without polluting RecordGameResultUseCase
 * or placing orchestration logic inside the Composition Root.
 */
export class SyncResultUseCaseDecorator<TInput>
  implements IUseCase<TInput, ProgressSnapshot | undefined>
{
  constructor(
    private readonly inner: IUseCase<TInput, ProgressSnapshot | undefined>,
    private readonly session: ISession,
    private readonly syncProgress: IUseCase<SyncProgressInput, unknown>,
    private readonly submitScore: IUseCase<SubmitScoreRequest, unknown>,
  ) {}

  async execute(input: TInput): Promise<ProgressSnapshot | undefined> {
    const saved = await this.inner.execute(input);
    if (saved !== undefined && this.session.isAuthenticated()) {
      await Promise.allSettled([
        this.syncProgress.execute({ gameId: saved.gameId }),
        this.submitScore.execute({
          gameId: saved.gameId,
          ...(saved.levelId !== undefined ? { levelId: saved.levelId } : {}),
          score: saved.score,
        }),
      ]);
    }
    return saved;
  }
}
