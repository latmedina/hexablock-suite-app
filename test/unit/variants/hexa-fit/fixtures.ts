import type { HexCoord } from '../../../../src/domain/geometry/HexCoord';
import type { IClock } from '../../../../src/domain/time/IClock';
import type { LevelDefinition } from '../../../../src/domain/IVariantFactory';
import type { FitLevelSpec } from '../../../../src/domain/variants/hexa-fit';

export const c = (q: number, r: number): HexCoord => ({ q, r });

/** Manual clock: tests move time forward with `advance`, they never wait. */
export class FakeClock implements IClock {
  constructor(private ms = 0) {}
  now(): number {
    return this.ms;
  }
  advance(ms: number): void {
    this.ms += ms;
  }
}

/**
 * Figure of 3 cells: (0,0) (1,0) (0,1).
 * p1 is a duo pointing E; p2 is a single cell.
 * Solution: p1 rotated once (E -> SE) covers (0,0) and (0,1); p2 covers (1,0).
 */
export const smallSpec = (): FitLevelSpec => ({
  cells: [c(0, 0), c(1, 0), c(0, 1)],
  pieces: [
    { id: 'p1', cells: [c(0, 0), c(1, 0)] },
    { id: 'p2', cells: [c(0, 0)] },
  ],
  solution: [
    { pieceId: 'p1', rotation: 1, anchor: c(0, 0) },
    { pieceId: 'p2', rotation: 0, anchor: c(1, 0) },
  ],
  timeLimitSec: 60,
});

export const smallLevel = (spec: unknown = smallSpec()): LevelDefinition<unknown> => ({
  gameId: 'hexa-fit',
  levelId: 'fit-01',
  order: 1,
  version: 1,
  spec,
});
