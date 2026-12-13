import type { HexCoord } from '../../../src/domain/geometry/HexCoord';
import { UndoHistory, UndoRedoHistory } from '../../../src/domain/history';
import type { IHistoryPolicy } from '../../../src/domain/history/IHistoryPolicy';
import type { FakeMove, FakeState } from '../../doubles/FakeVariant';

const RING: readonly HexCoord[] = [
  { q: 0, r: 0 },
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
];

/**
 * Layer 3 — Object Mother for generic GameEngine test inputs and history policies.
 * Static factories returning fresh values on every call.
 */
export class GameEngineMother {
  static ringCoord(index: number): HexCoord {
    const coord = RING[index]!;
    return { q: coord.q, r: coord.r };
  }

  static allRingCoords(): HexCoord[] {
    return RING.map(coord => ({ q: coord.q, r: coord.r }));
  }

  static ringMove(index: number): FakeMove {
    return { at: GameEngineMother.ringCoord(index), label: `c${index}` };
  }

  static firstSixRingMoves(): FakeMove[] {
    return [0, 1, 2, 3, 4, 5].map(i => GameEngineMother.ringMove(i));
  }

  static singleUndoHistory(): IHistoryPolicy<FakeState> {
    return new UndoHistory<FakeState>(1);
  }

  static unlimitedUndoRedoHistory(): IHistoryPolicy<FakeState> {
    return new UndoRedoHistory<FakeState>();
  }
}
