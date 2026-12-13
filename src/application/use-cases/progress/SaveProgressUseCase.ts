import type {
  IProgressModel,
  ProgressSnapshot,
} from '../../../domain/scoring/IProgressModel';
import {
  HighScoreProgress,
  LevelProgress,
} from '../../../domain/scoring/progress';
import { ApplicationError } from '../../ApplicationError';
import type { IProgressRepository } from '../../ports';
import type { IUseCase } from '../IUseCase';

export type ProgressModelResolver = (gameId: string) => IProgressModel | undefined;

const defaultHighScoreModel = new HighScoreProgress();
const defaultLevelModel = new LevelProgress();

function validateSnapshot(snapshot: ProgressSnapshot): ProgressSnapshot {
  const gameId = snapshot.gameId.trim();
  if (gameId.length === 0) {
    throw new ApplicationError('progress.invalidGameId');
  }
  if (!Number.isFinite(snapshot.score) || snapshot.score < 0) {
    throw new ApplicationError('progress.invalidScore');
  }
  if (
    snapshot.stars !== undefined &&
    (!Number.isSafeInteger(snapshot.stars) ||
      snapshot.stars < 0 ||
      snapshot.stars > 3)
  ) {
    throw new ApplicationError('progress.invalidStars');
  }
  const levelId = snapshot.levelId?.trim();
  return {
    gameId,
    ...(levelId !== undefined && levelId.length > 0 ? { levelId } : {}),
    score: Math.floor(snapshot.score),
    ...(snapshot.stars !== undefined ? { stars: snapshot.stars } : {}),
  };
}

/**
 * Generic use case that records progress for any game variant (endless high score
 * or level-based best score + stars) without branching on gameId.
 */
export class SaveProgressUseCase
  implements IUseCase<ProgressSnapshot, ProgressSnapshot>
{
  constructor(
    private readonly repository: IProgressRepository,
    private readonly resolveModel?: ProgressModelResolver,
  ) {}

  async execute(input: ProgressSnapshot): Promise<ProgressSnapshot> {
    const incoming = validateSnapshot(input);
    const current = await this.repository.get(incoming.gameId, incoming.levelId);
    const model =
      this.resolveModel?.(incoming.gameId) ??
      (incoming.levelId !== undefined
        ? defaultLevelModel
        : defaultHighScoreModel);

    const reconciled = model.record(current, incoming);
    await this.repository.save(reconciled);
    return reconciled;
  }
}

export interface GetProgressInput {
  readonly gameId: string;
}

/** Reads all locally stored progress entries for one gameId. */
export class GetProgressUseCase
  implements IUseCase<GetProgressInput, readonly ProgressSnapshot[]>
{
  constructor(private readonly repository: IProgressRepository) {}

  async execute(input: GetProgressInput): Promise<readonly ProgressSnapshot[]> {
    const gameId = input.gameId.trim();
    if (gameId.length === 0) {
      throw new ApplicationError('progress.invalidGameId');
    }
    return this.repository.all(gameId);
  }
}
