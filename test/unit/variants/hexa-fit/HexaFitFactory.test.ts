import type { GameEvent } from '../../../../src/domain/engine/GameEvent';
import { HexaFitFactory, starsFor, type FitMove } from '../../../../src/domain/variants/hexa-fit';
import { c, FakeClock, smallLevel, smallSpec } from './fixtures';

const setup = () => {
  const clock = new FakeClock();
  const engine = new HexaFitFactory().createEngine({ seed: 0, clock, level: smallLevel() });
  return { clock, engine };
};
const placeP2: FitMove = { type: 'place', pieceId: 'p2', rotation: 0, anchor: c(1, 0) };

describe('Hexa Fit factory and engine', () => {
  it('should_win_with_formula_score_when_level_solution_is_replayed', () => {
    // Arrange
    const { clock, engine } = setup();
    const events: GameEvent[] = [];
    engine.subscribe({ onEvent: e => events.push(e) });

    // Act
    for (const step of smallSpec().solution) {
      clock.advance(40_000);
      engine.play({ type: 'place', ...step });
    }

    // Assert
    expect(engine.outcome).toBe('victory');
    expect(engine.state.score).toBe(1000 - 20 * (2 - 2) - 80);
    expect(starsFor(engine.state)).toBe(2);
    expect(events).toContainEqual({ type: 'Victory' });
  });

  it('should_clear_redo_when_new_move_follows_undo', () => {
    // Arrange
    const { engine } = setup();
    const { undo, redo } = engine.capabilities();
    engine.play(placeP2);
    undo!.undo();

    // Act
    engine.play({ type: 'place', pieceId: 'p2', rotation: 0, anchor: c(0, 1) });

    // Assert
    expect(redo!.canRedo()).toBe(false);
    expect(engine.state.board.get(c(0, 1))).toBe('p2');
  });

  it('should_restore_states_when_move_is_undone_and_redone', () => {
    // Arrange
    const { engine } = setup();
    const { undo, redo } = engine.capabilities();
    engine.play(placeP2);

    // Act
    undo!.undo();
    const afterUndo = engine.state;
    redo!.redo();

    // Assert
    expect(afterUndo.board.isEmpty(c(1, 0))).toBe(true);
    expect(afterUndo.moves).toBe(0);
    expect(engine.state.board.get(c(1, 0))).toBe('p2');
    expect(engine.state.moves).toBe(1);
  });

  it('should_change_nothing_when_move_is_rejected', () => {
    // Arrange
    const { engine } = setup();
    engine.play(placeP2);
    const before = engine.state;

    // Act
    const result = engine.play({ type: 'place', pieceId: 'p1', rotation: 0, anchor: c(0, 0) });

    // Assert
    expect(result).toEqual({ ok: false, reason: 'move.cellOccupied' });
    expect(engine.state).toBe(before);
  });

  it('should_throw_when_context_has_no_level', () => {
    // Arrange
    const factory = new HexaFitFactory();

    // Act
    const create = () => factory.createEngine({ seed: 0, clock: new FakeClock() });

    // Assert
    expect(create).toThrow(/level/);
  });

  it('should_unlock_next_level_when_previous_level_is_completed', () => {
    // Arrange
    const factory = new HexaFitFactory();
    const completed = [{ gameId: 'hexa-fit', levelId: 'fit-01', score: 880, stars: 2 }];

    // Act
    const unlocked = factory.progress.isUnlocked('fit-02', completed);

    // Assert
    expect(factory.gameId).toBe('hexa-fit');
    expect(unlocked).toBe(true);
    expect(factory.progress.isUnlocked('fit-03', completed)).toBe(false);
  });
});
