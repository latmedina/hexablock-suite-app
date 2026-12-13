import type { IHexBoard } from '../../board/IHexBoard';
import { HexagonShape } from '../../board/HexagonShape';
import { HexBoard } from '../../board/HexBoard';
import type { GameEvent } from '../../engine/GameEvent';
import type { GameOutcome } from '../../engine/GameState';
import type { IGameRules, Resolution } from '../../engine/IGameRules';
import type { HexDirection } from '../../geometry/HexCoord';
import { SeededRandom } from '../../random/SeededRandom';
import type { MergeMove, MergeState } from './HexaMergeTypes';
import { SlideMerge } from './SlideMerge';
import { Tile } from './Tile';

export const MERGE_RADIUS = 2;
export const DIRECTIONS: readonly HexDirection[] = ['E', 'NE', 'NW', 'W', 'SW', 'SE'];

/** Puts a 2 (p = 0.9) or a 4 (p = 0.1) on a random empty cell; returns the board and the new RNG state. */
export const spawn = (board: IHexBoard<Tile>, rngState: number): { board: IHexBoard<Tile>; rngState: number } => {
  const empty = [...board.shape.coords()].filter(c => board.isEmpty(c));
  if (empty.length === 0) return { board, rngState };
  const rng = new SeededRandom(0);
  rng.restore(rngState);
  const at = empty[rng.nextInt(empty.length)]!;
  const tile = new Tile(rng.next() < 0.9 ? 2 : 4);
  return { board: board.with(at, tile), rngState: rng.snapshot() };
};

/**
 * Hexa Merge (assignment 1.4, docs/specs/game-rules-v1.md).
 * Endless with a target: reaching it emits TargetReached (victory screen with "keep playing");
 * the game ends in defeat when no direction changes the board.
 */
export class HexaMergeRules implements IGameRules<Tile, MergeMove, MergeState> {
  private readonly slider = new SlideMerge<Tile>();

  constructor(
    private readonly seed: number,
    private readonly target = 2048,
    private readonly radius = MERGE_RADIUS,
  ) {}

  initialState(): MergeState {
    let board: IHexBoard<Tile> = new HexBoard<Tile>(new HexagonShape(this.radius));
    let rngState = new SeededRandom(this.seed).snapshot();
    for (let i = 0; i < 2; i++) ({ board, rngState } = spawn(board, rngState));
    return { board, score: 0, outcome: 'playing', lastMerged: [], target: this.target, targetReached: false, rngState };
  }

  validate(state: MergeState, move: MergeMove): string | null {
    if (!DIRECTIONS.includes(move.direction)) return 'move.unknownDirection';
    return this.slider.slide(state.board, move.direction).moved ? null : 'move.noChange';
  }

  apply(state: MergeState, move: MergeMove): MergeState {
    const { board, merged } = this.slider.slide(state.board, move.direction);
    return { ...state, board, lastMerged: merged.map(t => t.value) };
  }

  resolve(state: MergeState): Resolution<MergeState> {
    const { board, rngState } = spawn(state.board, state.rngState);
    const events: GameEvent[] = state.lastMerged.map(value => ({ type: 'TileMerged', value }));
    const reached = !state.targetReached && state.lastMerged.some(v => v >= state.target);
    if (reached) events.push({ type: 'TargetReached', value: state.target });
    return { state: { ...state, board, rngState, targetReached: state.targetReached || reached }, events };
  }

  outcome(state: MergeState): GameOutcome {
    return DIRECTIONS.some(d => this.slider.slide(state.board, d).moved) ? 'playing' : 'defeat';
  }
}
