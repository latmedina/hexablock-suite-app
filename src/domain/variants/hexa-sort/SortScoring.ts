import type { GameEvent } from '../../engine/GameEvent';
import type { IScoringPolicy } from '../../scoring/IScoringPolicy';
import type { HexaSortState } from './HexaSortTypes';

/**
 * Hexa Sort scoring policy (docs/specs/game-rules-v1.md):
 *   points per tile removed = 10 × cascade depth (1st removal in turn = 1, 2nd = 2, ...).
 * Example: 10 red cleared (depth 1) + 12 blue cleared (depth 2) → 100 + 240 = 340.
 */
export class SortScoring implements IScoringPolicy<HexaSortState> {
  constructor(private readonly perTile = 10) {}

  score(
    _previous: HexaSortState,
    _next: HexaSortState,
    events: readonly GameEvent[],
  ): number {
    let depth = 0;
    let points = 0;

    for (const event of events) {
      if (event.type === 'StackCleared') {
        depth += 1;
        points += event.size * this.perTile * depth;
      }
    }

    return points;
  }
}
