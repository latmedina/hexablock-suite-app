import type { GameEvent } from '../../engine/GameEvent';
import type { IScoringPolicy } from '../../scoring/IScoringPolicy';
import type { MergeState } from './HexaMergeTypes';

/** Points per turn = sum of the values produced by each merge (4+4 → 8 and 2+2 → 4 give 12). */
export class MergeScoring implements IScoringPolicy<MergeState> {
  score(_previous: MergeState, _next: MergeState, events: readonly GameEvent[]): number {
    return events.reduce((sum, e) => (e.type === 'TileMerged' ? sum + e.value : sum), 0);
  }
}
