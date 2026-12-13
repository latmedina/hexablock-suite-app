import type { ProgressSnapshot } from '../../../domain/scoring/IProgressModel';
import type { IGameSessions, IVariantCatalog } from '../../ports';
import type { IUseCase } from '../IUseCase';
import type { SessionInput } from '../game/GameUseCases';

/**
 * Turns a running or finished game into a progress entry (DATA-01): a won level records its
 * score and stars, an endless game records its score as a high-score candidate. A lost level
 * or a zero score records nothing. No `if` on the game id: the game's own progress model
 * rates the stars, and SaveProgressUseCase keeps only improvements.
 */
export class RecordGameResultUseCase implements IUseCase<SessionInput, ProgressSnapshot | undefined> {
  constructor(
    private readonly sessions: IGameSessions,
    private readonly catalog: IVariantCatalog,
    private readonly save: IUseCase<ProgressSnapshot, ProgressSnapshot>,
  ) {}

  async execute(input: SessionInput): Promise<ProgressSnapshot | undefined> {
    const session = this.sessions.get(input.sessionId);
    const state = session.engine.state;
    const levelGame = session.levelId !== undefined;
    if (levelGame ? state.outcome !== 'victory' : state.score <= 0) return undefined;

    const stars = this.catalog.progress(session.gameId).starsOf?.(state);
    return this.save.execute({
      gameId: session.gameId,
      ...(session.levelId !== undefined && { levelId: session.levelId }),
      score: state.score,
      ...(stars !== undefined && { stars }),
    });
  }
}
