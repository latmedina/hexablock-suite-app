import { HexagonShape, HexBoard } from '../../src/domain/board';
import type { IHexBoard } from '../../src/domain/board';
import type { GameEvent } from '../../src/domain/engine/GameEvent';
import type { GameOutcome, GameState } from '../../src/domain/engine/GameState';
import type { IGameRules, Resolution } from '../../src/domain/engine/IGameRules';
import type { HexCoord } from '../../src/domain/geometry/HexCoord';
import type { IScoringPolicy } from '../../src/domain/scoring/IScoringPolicy';
import type { FakeCell } from './FakeCell';
import { GameEngine } from '../../src/domain/engine/GameEngine';
import { NoHistory, type IHistoryPolicy } from '../../src/domain/history';
import type { GameId, IVariantFactory, VariantContext } from '../../src/domain/IVariantFactory';
import type { IProgressModel } from '../../src/domain/scoring/IProgressModel';

/**
 * A variant that exists only in tests. It proves the engine depends on no concrete game:
 * place a labelled cell on an empty spot of a radius-1 hexagon (7 cells); when the board
 * is full it is cleared. Victory at `target` points.
 */
export interface FakeMove {
  readonly at: HexCoord;
  readonly label: string;
}

export interface FakeState extends GameState<FakeCell> {
  readonly placed: number;
}

export class FakeRules implements IGameRules<FakeCell, FakeMove, FakeState> {
  constructor(private readonly target = 100) {}

  initialState(): FakeState {
    return { board: new HexBoard<FakeCell>(new HexagonShape(1)), score: 0, outcome: 'playing', placed: 0 };
  }

  validate(state: FakeState, move: FakeMove): string | null {
    if (!state.board.shape.contains(move.at)) return 'move.outsideBoard';
    return state.board.isEmpty(move.at) ? null : 'move.cellOccupied';
  }

  apply(state: FakeState, move: FakeMove): FakeState {
    return { ...state, board: state.board.with(move.at, { label: move.label }), placed: state.placed + 1 };
  }

  resolve(state: FakeState): Resolution<FakeState> {
    const coords = [...state.board.shape.coords()];
    if (coords.some(c => state.board.isEmpty(c))) return { state, events: [] };
    let board: IHexBoard<FakeCell> = state.board;
    for (const c of coords) board = board.with(c, undefined);
    const events: GameEvent[] = [{ type: 'LineCleared', lines: 1, cells: coords.length }];
    return { state: { ...state, board }, events };
  }

  outcome(state: FakeState): GameOutcome {
    return state.score >= this.target ? 'victory' : 'playing';
  }
}

/** 1 point per placed cell plus 10 per cleared cell. */
export class FakeScoring implements IScoringPolicy<FakeState> {
  score(_previous: FakeState, _next: FakeState, events: readonly GameEvent[]): number {
    const cleared = events.reduce((sum, e) => (e.type === 'LineCleared' ? sum + e.cells : sum), 0);
    return 1 + cleared * 10;
  }
}

/** Abstract Factory of the fake variant: proves a game plugs in without touching the engine. */
export class FakeFactory implements IVariantFactory<FakeCell, FakeMove, FakeState> {
  readonly progress: IProgressModel = {
    record: (current, result) => (current === undefined || result.score > current.score ? result : current),
    isUnlocked: () => true,
  };

  constructor(
    readonly gameId: GameId = 'fake-game',
    private readonly history: () => IHistoryPolicy<FakeState> = () => new NoHistory<FakeState>(),
    private readonly target = 100,
  ) {}

  createEngine(_context: VariantContext): GameEngine<FakeCell, FakeMove, FakeState> {
    return new GameEngine(new FakeRules(this.target), new FakeScoring(), this.history());
  }
}
