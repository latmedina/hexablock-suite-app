import type {
  RemoteProgress,
  SubmitScoreRequest,
} from '../../../src/application/ports';
import type { ProgressSnapshot } from '../../../src/domain/scoring/IProgressModel';

/**
 * Layer 3 — Object Mother for remote sync, auth, and leaderboard commands.
 * Static factories returning fresh objects on every call.
 */
export class SyncMother {
  static remoteFitProgress(): RemoteProgress {
    return {
      userId: 'u-1',
      gameId: 'hexa-fit',
      highScore: 1400,
      levels: [
        { levelId: 'fit-01', completed: true, stars: 3, bestScore: 900 },
        { levelId: 'fit-02', completed: true, stars: 1, bestScore: 700 },
      ],
      updatedAt: '2026-12-02T20:00:00.000Z',
    };
  }

  static offlineFitSnapshots(): ProgressSnapshot[] {
    return [
      { gameId: 'hexa-fit', score: 1100 },
      { gameId: 'hexa-fit', levelId: 'fit-01', score: 980, stars: 2 },
      { gameId: 'hexa-fit', levelId: 'fit-03', score: 850, stars: 2 },
    ];
  }

  static scoreSubmission(
    gameId: string,
    score: number,
    levelId?: string,
  ): SubmitScoreRequest {
    return {
      gameId,
      score,
      ...(levelId !== undefined ? { levelId } : {}),
    };
  }
}
