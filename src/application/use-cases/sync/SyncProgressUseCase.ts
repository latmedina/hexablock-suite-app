import type { GameId } from '../../../domain/IVariantFactory';
import type { ProgressSnapshot } from '../../../domain/scoring/IProgressModel';
import { ApplicationError } from '../../ApplicationError';
import type {
  GetLeaderboardRequest,
  IApiClient,
  IProgressRepository,
  RemoteLeaderboardEntry,
  RemoteLeaderboardResponse,
  RemoteLevelProgress,
  RemoteProgress,
  RemoteProgressPayload,
  SubmitScoreRequest,
} from '../../ports';
import type { IUseCase } from '../IUseCase';

export interface SyncProgressInput {
  readonly gameId: GameId;
}

function toRemotePayload(
  localEntries: readonly ProgressSnapshot[],
): RemoteProgressPayload {
  let highScore = 0;
  const byLevel = new Map<string, RemoteLevelProgress>();

  for (const entry of localEntries) {
    highScore = Math.max(highScore, entry.score);
    if (entry.levelId !== undefined) {
      const existing = byLevel.get(entry.levelId);
      const stars = Math.max(existing?.stars ?? 0, entry.stars ?? 0);
      const bestScore = Math.max(existing?.bestScore ?? 0, entry.score);
      byLevel.set(entry.levelId, {
        levelId: entry.levelId,
        completed: true,
        stars,
        bestScore,
      });
    }
  }

  return {
    highScore,
    levels: [...byLevel.values()].sort((a, b) =>
      a.levelId.localeCompare(b.levelId),
    ),
  };
}

/**
 * Syncs local offline progress for one gameId with the remote API using max-merge
 * semantics so neither local offline marks nor remote marks are ever lost.
 */
export class SyncProgressUseCase
  implements IUseCase<SyncProgressInput, RemoteProgress>
{
  constructor(
    private readonly localProgress: IProgressRepository,
    private readonly api: IApiClient,
  ) {}

  async execute(input: SyncProgressInput): Promise<RemoteProgress> {
    const gameId = input.gameId.trim();
    if (gameId.length === 0) {
      throw new ApplicationError('progress.invalidGameId');
    }

    const localEntries = await this.localProgress.all(gameId);
    const payload = toRemotePayload(localEntries);
    const synced = await this.api.syncProgress(gameId, payload);

    // Reconcile server result back into local repository keeping maximums
    const currentGameWide = await this.localProgress.get(gameId);
    const mergedHighScore = Math.max(
      currentGameWide?.score ?? 0,
      synced.highScore,
    );
    if (mergedHighScore > 0 || currentGameWide !== undefined) {
      await this.localProgress.save({ gameId, score: mergedHighScore });
    }

    for (const remoteLevel of synced.levels) {
      if (!remoteLevel.completed && remoteLevel.bestScore === 0) continue;
      const currentLevel = await this.localProgress.get(
        gameId,
        remoteLevel.levelId,
      );
      const bestScore = Math.max(
        currentLevel?.score ?? 0,
        remoteLevel.bestScore,
      );
      const bestStars = Math.max(currentLevel?.stars ?? 0, remoteLevel.stars);
      await this.localProgress.save({
        gameId,
        levelId: remoteLevel.levelId,
        score: bestScore,
        ...(bestStars > 0 ? { stars: bestStars } : {}),
      });
    }

    return synced;
  }
}

/** Submits a score to the global API leaderboard (wrap with AuthorizationUseCaseDecorator). */
export class SubmitLeaderboardScoreUseCase
  implements IUseCase<SubmitScoreRequest, RemoteLeaderboardEntry>
{
  constructor(private readonly api: IApiClient) {}

  execute(input: SubmitScoreRequest): Promise<RemoteLeaderboardEntry> {
    return this.api.submitScore(input);
  }
}

/** Queries the ranking for one gameId (and optional levelId) without mixing games or levels. */
export class GetLeaderboardUseCase
  implements IUseCase<GetLeaderboardRequest, RemoteLeaderboardResponse>
{
  constructor(private readonly api: IApiClient) {}

  execute(input: GetLeaderboardRequest): Promise<RemoteLeaderboardResponse> {
    return this.api.getLeaderboard(input);
  }
}
