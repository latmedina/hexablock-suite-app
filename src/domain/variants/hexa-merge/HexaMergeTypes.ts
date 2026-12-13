import type { GameState } from '../../engine/GameState';
import type { HexDirection } from '../../geometry/HexCoord';
import type { Tile } from './Tile';

export interface MergeMove {
  readonly direction: HexDirection;
}

export interface MergeState extends GameState<Tile> {
  /** Values produced by the last slide (scoring and TileMerged events). */
  readonly lastMerged: readonly number[];
  /** Target tile (2048 by default). */
  readonly target: number;
  /** True once the target has appeared: the victory screen is shown only once. */
  readonly targetReached: boolean;
  /** Seeded generator state, part of the snapshot so undo restores it too. */
  readonly rngState: number;
}
