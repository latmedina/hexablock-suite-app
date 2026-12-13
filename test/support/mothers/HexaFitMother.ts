import type { HexCoord } from '../../../src/domain/geometry/HexCoord';
import type {
  FitLevelSpec,
  FitMove,
  Rotation,
} from '../../../src/domain/variants/hexa-fit';

/**
 * Layer 3 — Object Mother for Hexa Fit level specs and move commands.
 * Static factories returning fresh values on every call.
 */
export class HexaFitMother {
  static smallLevelSpec(): FitLevelSpec {
    return {
      cells: [{ q: 0, r: 0 }, { q: 1, r: 0 }, { q: 0, r: 1 }],
      pieces: [
        { id: 'p1', cells: [{ q: 0, r: 0 }, { q: 1, r: 0 }] },
        { id: 'p2', cells: [{ q: 0, r: 0 }] },
      ],
      solution: [
        { pieceId: 'p1', rotation: 1, anchor: { q: 0, r: 0 } },
        { pieceId: 'p2', rotation: 0, anchor: { q: 1, r: 0 } },
      ],
      timeLimitSec: 60,
    };
  }

  static placeP1(
    anchor: HexCoord = { q: 0, r: 0 },
    rotation: Rotation = 1,
  ): FitMove {
    return { type: 'place', pieceId: 'p1', rotation, anchor };
  }

  static placeP2(
    anchor: HexCoord = { q: 1, r: 0 },
    rotation: Rotation = 0,
  ): FitMove {
    return { type: 'place', pieceId: 'p2', rotation, anchor };
  }

  static remove(pieceId: string): FitMove {
    return { type: 'remove', pieceId };
  }

  static rotate(pieceId: string): FitMove {
    return { type: 'rotate', pieceId };
  }

  static invalidRotationPlace(): FitMove {
    return {
      type: 'place',
      pieceId: 'p2',
      rotation: 6 as Rotation,
      anchor: { q: 0, r: 0 },
    };
  }
}
