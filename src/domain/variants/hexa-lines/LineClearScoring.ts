import type { GameEvent } from '../../engine/GameEvent';
import type { IScoringPolicy } from '../../scoring/IScoringPolicy';
import type { LinesState } from './HexaLinesTypes';

/**
 * Points per turn = cells placed + 10 × cells cleared × lines cleared (combo) + 20 × (streak − 1).
 * Example: 4-cell piece, 2 lines with 15 unique cells, 3rd clearing turn in a row → 4 + 300 + 40 = 344.
 */
export class LineClearScoring implements IScoringPolicy<LinesState> {
  constructor(
    private readonly perCell = 10,
    private readonly perStreak = 20,
  ) {}

  score(_previous: LinesState, next: LinesState, events: readonly GameEvent[]): number {
    const clear = events.find(e => e.type === 'LineCleared');
    if (clear === undefined || clear.type !== 'LineCleared') return next.lastPlaced;
    return next.lastPlaced + this.perCell * clear.cells * clear.lines + this.perStreak * (next.streak - 1);
  }
}
