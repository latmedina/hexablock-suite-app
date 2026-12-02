import type { GameState } from '../../engine/GameState';
import type { HexCoord } from '../../geometry/HexCoord';
import type { Color, ColorStack } from './ColorStack';

export interface InitialStackSpec {
  readonly at: HexCoord;
  readonly tiles: ColorStack;
}

/** Variant-specific level specification shared with the API (docs/specs/game-rules-v1.md). */
export interface HexaSortSpec {
  readonly radius: number;
  readonly colors: readonly Color[];
  readonly goals: number;
  readonly seed: number;
  readonly blocked: readonly HexCoord[];
  readonly initialStacks: readonly InitialStackSpec[];
}

export interface HexaSortMove {
  /** Empty board cell where the offered stack is placed. */
  readonly at: HexCoord;
}

/**
 * Plain immutable state for Hexa Sort (extends GameState<ColorStack>).
 * Randomness lives in `rngState` so the engine remains pure and deterministic.
 */
export interface HexaSortState extends GameState<ColorStack> {
  /** Stack currently offered to the player. */
  readonly offered: ColorStack;
  /** Number of 10+ top-run removals completed so far. */
  readonly goals: number;
  /** Target goals required to win the level. */
  readonly targetGoals: number;
  /** Cell placed in the current turn (seeds the FIFO cascade queue). */
  readonly lastPlaced: HexCoord | null;
  /** Snapshot of SeededRandom state after drawing `offered`. */
  readonly rngState: number;
  /** Optional deterministic queue used by scripted unit tests. */
  readonly scriptedQueue?: readonly ColorStack[];
}

export const DEFAULT_SORT_RADIUS = 2;
export const DEFAULT_SORT_GOALS = 3;
export const SORT_CLEAR_THRESHOLD = 10;
export const DEFAULT_SORT_COLORS: readonly Color[] = Object.freeze([
  'red',
  'blue',
  'green',
  'yellow',
]);
