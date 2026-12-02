import { GameEngine } from '../../../src/domain/engine/GameEngine';
import type { GameEvent } from '../../../src/domain/engine/GameEvent';
import { UndoHistory, UndoRedoHistory } from '../../../src/domain/history';
import type { FakeCell } from '../../doubles/FakeCell';
import { FakeRules, FakeScoring, type FakeMove, type FakeState } from '../../doubles/FakeVariant';

const ring = [
  { q: 0, r: 0 },
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
];
const place = (i: number): FakeMove => ({ at: ring[i]!, label: `c${i}` });
const engineWith = (history?: ConstructorParameters<typeof GameEngine<FakeCell, FakeMove, FakeState>>[2], target?: number) =>
  new GameEngine<FakeCell, FakeMove, FakeState>(new FakeRules(target), new FakeScoring(), history);

describe('GameEngine with a fake variant', () => {
  it('should_apply_move_score_and_notify_when_move_is_valid', () => {
    // Arrange
    const engine = engineWith();
    const seen: GameEvent[] = [];
    engine.subscribe({ onEvent: e => seen.push(e) });

    // Act
    const result = engine.play(place(0));

    // Assert
    expect(result.ok).toBe(true);
    expect(engine.state.board.get(ring[0]!)).toEqual({ label: 'c0' });
    expect(engine.state.score).toBe(1);
    expect(seen.map(e => e.type)).toEqual(['MoveApplied', 'ScoreChanged']);
  });

  it('should_keep_state_untouched_when_move_is_invalid', () => {
    // Arrange
    const engine = engineWith(new UndoRedoHistory<FakeState>());
    engine.play(place(0));
    const before = engine.state;

    // Act
    const result = engine.play(place(0));

    // Assert
    expect(result).toEqual({ ok: false, reason: 'move.cellOccupied' });
    expect(engine.state).toBe(before);
    engine.capabilities().undo?.undo();
    expect(engine.state.placed).toBe(0);
  });

  it('should_run_resolution_and_publish_rule_events_when_board_fills', () => {
    // Arrange
    const engine = engineWith();
    for (let i = 0; i < 6; i++) engine.play(place(i));

    // Act
    const result = engine.play(place(6));

    // Assert
    expect(result.ok && result.events.map(e => e.type)).toEqual(['LineCleared', 'MoveApplied', 'ScoreChanged']);
    expect(result.ok && result.points).toBe(71);
    expect(ring.every(c => engine.state.board.isEmpty(c))).toBe(true);
  });

  it('should_reject_moves_when_game_is_already_won', () => {
    // Arrange
    const engine = engineWith(undefined, 2);
    engine.play(place(0));
    engine.play(place(1));

    // Act
    const result = engine.play(place(2));

    // Assert
    expect(engine.outcome).toBe('victory');
    expect(result).toEqual({ ok: false, reason: 'move.gameFinished' });
  });

  it('should_expose_no_undo_or_redo_when_history_is_disabled', () => {
    // Arrange
    const engine = engineWith();

    // Act
    const capabilities = engine.capabilities();

    // Assert
    expect(capabilities.undo).toBeUndefined();
    expect(capabilities.redo).toBeUndefined();
  });

  it('should_undo_only_the_last_move_when_history_limit_is_one', () => {
    // Arrange
    const engine = engineWith(new UndoHistory<FakeState>(1));
    engine.play(place(0));
    engine.play(place(1));
    const { undo, redo } = engine.capabilities();

    // Act
    undo?.undo();
    undo?.undo();

    // Assert
    expect(redo).toBeUndefined();
    expect(engine.state.placed).toBe(1);
    expect(undo?.canUndo()).toBe(false);
  });

  it('should_redo_undone_move_when_history_supports_redo', () => {
    // Arrange
    const engine = engineWith(new UndoRedoHistory<FakeState>());
    engine.play(place(0));
    const afterMove = engine.state;
    const { undo, redo } = engine.capabilities();
    undo?.undo();

    // Act
    redo?.redo();

    // Assert
    expect(engine.state).toBe(afterMove);
  });

  it('should_discard_redo_branch_when_new_move_follows_undo', () => {
    // Arrange
    const engine = engineWith(new UndoRedoHistory<FakeState>());
    engine.play(place(0));
    const { undo, redo } = engine.capabilities();
    undo?.undo();

    // Act
    engine.play(place(1));

    // Assert
    expect(redo?.canRedo()).toBe(false);
    expect(engine.state.board.isEmpty(ring[0]!)).toBe(true);
  });

  it('should_reset_board_and_history_when_game_restarts', () => {
    // Arrange
    const engine = engineWith(new UndoRedoHistory<FakeState>());
    engine.play(place(0));

    // Act
    engine.start();

    // Assert
    expect(engine.state.placed).toBe(0);
    expect(engine.capabilities().undo?.canUndo()).toBe(false);
  });

  it('should_stop_notifying_when_observer_unsubscribes', () => {
    // Arrange
    const engine = engineWith();
    const seen: GameEvent[] = [];
    const unsubscribe = engine.subscribe({ onEvent: e => seen.push(e) });
    unsubscribe();

    // Act
    engine.play(place(0));

    // Assert
    expect(seen).toHaveLength(0);
  });
});
