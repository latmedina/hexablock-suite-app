import type { ProgressSnapshot } from '../../../src/domain/scoring/IProgressModel';

/**
 * Layer 3 — Object Mother for local progress snapshots (Value Objects / Parameter Objects).
 * Static factories returning fresh immutable instances per call.
 */
export class ProgressMother {
  static linesScore(score: number): ProgressSnapshot {
    return { gameId: 'hexa-lines', score };
  }

  static mergeScore(score: number): ProgressSnapshot {
    return { gameId: 'hexa-merge', score };
  }

  static fitLevel(
    levelId: string,
    score: number,
    stars: number,
  ): ProgressSnapshot {
    return { gameId: 'hexa-fit', levelId, score, stars };
  }

  static sortLevel(levelId: string, score: number): ProgressSnapshot {
    return { gameId: 'hexa-sort', levelId, score };
  }

  static emptyGameId(): ProgressSnapshot {
    return { gameId: '   ', score: 100 };
  }

  static negativeScore(): ProgressSnapshot {
    return { gameId: 'hexa-lines', score: -5 };
  }

  static outOfRangeStars(): ProgressSnapshot {
    return { gameId: 'hexa-fit', levelId: 'fit-01', score: 100, stars: 4 };
  }
}
