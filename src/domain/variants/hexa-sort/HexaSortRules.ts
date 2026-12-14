import {
  CustomShape,
  HexagonShape,
  HexBoard,
  type IBoardShape,
  type IHexBoard,
} from '../../board';
import type { GameEvent } from '../../engine/GameEvent';
import type {
  GameOutcome,
  IGameRules,
  Resolution,
} from '../../engine/IGameRules';
import { toKey, type HexCoord } from '../../geometry/HexCoord';
import type { IPieceSource } from '../../pieces/IPieceSource';
import { SeededRandom } from '../../random/SeededRandom';
import {
  appendRun,
  createColorStack,
  splitTopRun,
  topColor,
  topRunLength,
  type ColorStack,
} from './ColorStack';
import {
  DEFAULT_SORT_COLORS,
  DEFAULT_SORT_GOALS,
  DEFAULT_SORT_RADIUS,
  SORT_CLEAR_THRESHOLD,
  type HexaSortMove,
  type HexaSortSpec,
  type HexaSortState,
  type SortCascadeStep,
} from './HexaSortTypes';
import { drawRandomStack } from './StackTraySource';

export interface HexaSortRulesOptions {
  readonly spec?: Partial<HexaSortSpec>;
  readonly seed?: number;
  /** Optional injected stack source (defaults to SeededRandom via drawRandomStack). */
  readonly stackSource?: IPieceSource<ColorStack>;
}

function buildShape(radius: number, blocked: readonly HexCoord[]): IBoardShape {
  const base = new HexagonShape(radius);
  if (blocked.length === 0) return base;

  const blockedKeys = new Set(blocked.map((coord) => toKey(coord)));
  const openCoords = [...base.coords()].filter(
    (coord) => !blockedKeys.has(toKey(coord)),
  );
  return new CustomShape(openCoords);
}

/**
 * Hexa Sort rules strategy (docs/specs/game-rules-v1.md):
 * - Board: hexagon radius 2 (19 cells) with optional blocked cells.
 * - Move `{ at }`: place the offered stack on an empty cell.
 * - Deterministic FIFO cascade visiting neighbours in fixed order E, NE, NW, W, SW, SE:
 *   - matching top colour moves whole top run to the stack holding more of it on top;
 *   - ties transfer into the popped cell `x` (initially the placed cell);
 *   - when a destination's top run reaches >= 10, that entire top run is removed (+1 goal);
 *   - every cell whose top changed is re-queued until the queue is empty.
 * - Victory: goals >= targetGoals. Defeat: after resolving, no empty cell remains.
 */
export class HexaSortRules
  implements IGameRules<ColorStack, HexaSortMove, HexaSortState>
{
  private readonly spec: HexaSortSpec;
  private readonly shape: IBoardShape;
  private readonly stackSource?: IPieceSource<ColorStack>;

  constructor(options: HexaSortRulesOptions = {}) {
    const partial = options.spec ?? {};
    const radius = partial.radius ?? DEFAULT_SORT_RADIUS;
    const colors = partial.colors ?? DEFAULT_SORT_COLORS;
    const goals = partial.goals ?? DEFAULT_SORT_GOALS;
    const seed = partial.seed ?? options.seed ?? 1;
    const blocked = partial.blocked ?? [];
    const initialStacks = partial.initialStacks ?? [];

    if (!Number.isSafeInteger(radius) || radius < 1) {
      throw new RangeError('Hexa Sort radius must be an integer >= 1.');
    }
    if (colors.length < 2) {
      throw new RangeError('Hexa Sort requires at least 2 colours.');
    }
    if (!Number.isSafeInteger(goals) || goals < 1) {
      throw new RangeError('Hexa Sort goals must be an integer >= 1.');
    }

    this.spec = { radius, colors, goals, seed, blocked, initialStacks };
    this.shape = buildShape(radius, blocked);
    this.stackSource = options.stackSource;
  }

  initialState(): HexaSortState {
    let board: IHexBoard<ColorStack> = new HexBoard<ColorStack>(this.shape);
    for (const entry of this.spec.initialStacks) {
      if (!board.shape.contains(entry.at)) {
        throw new RangeError(
          `Initial stack coordinate (${entry.at.q},${entry.at.r}) is outside the board.`,
        );
      }
      board = board.with(entry.at, createColorStack(entry.tiles));
    }

    const rng = new SeededRandom(this.spec.seed);
    const offered = this.drawNext(rng);

    return {
      board,
      score: 0,
      outcome: 'playing',
      offered,
      goals: 0,
      targetGoals: this.spec.goals,
      lastPlaced: null,
      rngState: rng.snapshot(),
      lastSteps: [],
    };
  }

  validate(state: HexaSortState, move: HexaSortMove): string | null {
    if (!state.board.shape.contains(move.at)) {
      return 'move.outsideBoard';
    }
    if (!state.board.isEmpty(move.at)) {
      return 'move.cellOccupied';
    }
    return null;
  }

  apply(state: HexaSortState, move: HexaSortMove): HexaSortState {
    const nextBoard = state.board.with(move.at, state.offered);
    const rng = new SeededRandom(0);
    rng.restore(state.rngState);

    const nextOffered = this.drawNext(rng);

    return {
      ...state,
      board: nextBoard,
      offered: nextOffered,
      lastPlaced: move.at,
      rngState: rng.snapshot(),
      lastSteps: [{ kind: 'place', at: move.at, stack: state.offered }],
    };
  }

  resolve(state: HexaSortState): Resolution<HexaSortState> {
    if (state.lastPlaced === null) {
      return { state, events: [] };
    }

    let board = state.board;
    let goals = state.goals;
    const events: GameEvent[] = [];
    const steps: SortCascadeStep[] = [...(state.lastSteps ?? [])];

    const queue: HexCoord[] = [];
    const queued = new Set<string>();
    const enqueue = (coord: HexCoord): void => {
      const key = toKey(coord);
      if (!queued.has(key)) {
        queued.add(key);
        queue.push(coord);
      }
    };

    const clearIfThresholdReached = (coord: HexCoord): boolean => {
      const stack = board.get(coord);
      if (stack === undefined || topRunLength(stack) < SORT_CLEAR_THRESHOLD) {
        return false;
      }
      const { color, run, remaining } = splitTopRun(stack);
      board = board.with(coord, remaining);
      goals += 1;
      steps.push({ kind: 'clear', at: coord, color, count: run.length, goalsAfter: goals });
      events.push({ type: 'StackCleared', color, size: run.length });
      if (remaining !== undefined) {
        enqueue(coord);
      }
      return true;
    };

    enqueue(state.lastPlaced);

    // FIFO cascade: each transfer merges two top runs and each clear removes tiles,
    // strictly decreasing total colour runs on the board so the queue always empties.
    while (queue.length > 0) {
      const x = queue.shift()!;
      queued.delete(toKey(x));

      clearIfThresholdReached(x);
      if (board.get(x) === undefined) continue;

      // Neighbours are yielded in fixed E, NE, NW, W, SW, SE order by HexBoard.
      for (const v of board.neighbours(x)) {
        const xStack = board.get(x);
        if (xStack === undefined) break;

        const vStack = board.get(v);
        if (vStack === undefined) continue;

        const xColor = topColor(xStack);
        const vColor = topColor(vStack);
        if (xColor === undefined || xColor !== vColor) continue;

        const xTop = topRunLength(xStack);
        const vTop = topRunLength(vStack);

        // Move whole top run to the stack holding more of it; on a tie, destination is x.
        const destCoord = vTop > xTop ? v : x;
        const srcCoord = destCoord === x ? v : x;
        const destStack = destCoord === x ? xStack : vStack;
        const srcStack = srcCoord === x ? xStack : vStack;

        const { color, run, remaining } = splitTopRun(srcStack);
        const updatedDest = appendRun(destStack, run);
        board = board.with(srcCoord, remaining).with(destCoord, updatedDest);
        steps.push({ kind: 'transfer', from: srcCoord, to: destCoord, color, count: run.length });
        events.push({ type: 'StackMerged', color, size: run.length });

        if (remaining !== undefined) {
          enqueue(srcCoord);
        }

        const cleared = clearIfThresholdReached(destCoord);
        if (!cleared && board.get(destCoord) !== undefined) {
          enqueue(destCoord);
        }
      }
    }

    return {
      state: {
        ...state,
        board,
        goals,
        lastPlaced: null,
        lastSteps: steps,
      },
      events,
    };
  }

  outcome(state: HexaSortState): GameOutcome {
    if (state.goals >= state.targetGoals) {
      return 'victory';
    }
    for (const coord of state.board.shape.coords()) {
      if (state.board.isEmpty(coord)) {
        return 'playing';
      }
    }
    return 'defeat';
  }

  private drawNext(rng: SeededRandom): ColorStack {
    if (this.stackSource !== undefined && this.stackSource.hasNext()) {
      return createColorStack(this.stackSource.next());
    }
    return drawRandomStack(this.spec.colors, rng);
  }
}
