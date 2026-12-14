import type { GameId } from '../../../src/domain/IVariantFactory';
import type { HexCoord } from '../../../src/domain/geometry/HexCoord';

export interface EndlessPlayScenario {
  readonly gameId: GameId;
  readonly seed: number;
  readonly pieceIndex: number;
  readonly anchor: HexCoord;
}

/**
 * Layer 3 — Object Mother for game progress use-case scenarios.
 * Static factories returning fresh immutable data per call.
 */
export class GameProgressMother {
  static fitLevelIds(): readonly string[] {
    return Array.from({ length: 15 }, (_, i) => `fit-${String(i + 1).padStart(2, '0')}`);
  }

  static firstFitLevelId(): string {
    return 'fit-01';
  }

  static linesEndlessScenario(seed = 7): EndlessPlayScenario {
    return {
      gameId: 'hexa-lines',
      seed,
      pieceIndex: 0,
      anchor: { q: 0, r: 0 },
    };
  }

  static existingLinesHighScore(): number {
    return 500;
  }
}
