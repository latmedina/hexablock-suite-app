import { InMemoryGameSessions } from '../../../src/adapters/repositories/InMemoryGameSessions';
import { ApplicationError } from '../../../src/application/ApplicationError';
import {
  ApplyMoveUseCase,
  RedoMoveUseCase,
  StartGameUseCase,
  UndoMoveUseCase,
} from '../../../src/application/use-cases/game/GameUseCases';
import { UndoRedoHistory } from '../../../src/domain/history';
import { VariantRegistry } from '../../../src/main/VariantRegistry';
import { FakeFactory, type FakeMove, type FakeState } from '../../doubles/FakeVariant';

const clock = { now: () => 1000 };
const move = (q: number, r: number): FakeMove => ({ at: { q, r }, label: `${q}${r}` });

const setup = (factory = new FakeFactory()) => {
  const catalog = new VariantRegistry().register(factory);
  const sessions = new InMemoryGameSessions();
  let n = 0;
  return {
    start: new StartGameUseCase(catalog, sessions, clock, { next: () => `id-${n++}` }),
    apply: new ApplyMoveUseCase(sessions),
    undo: new UndoMoveUseCase(sessions),
    redo: new RedoMoveUseCase(sessions),
  };
};

const rejectsWith = async (promise: Promise<unknown>, code: string) => {
  let caught: unknown;
  try {
    await promise;
  } catch (e) {
    caught = e;
  }
  expect(caught instanceof ApplicationError && caught.code).toBe(code);
};

describe('generic game use cases with a fake variant', () => {
  it('should_start_a_playing_session_when_game_is_registered', async () => {
    // Arrange
    const { start } = setup();

    // Act
    const snapshot = await start.execute({ gameId: 'fake-game', seed: 7 });

    // Assert
    expect(snapshot.sessionId).toBe('id-0');
    expect(snapshot.outcome).toBe('playing');
    expect(snapshot.score).toBe(0);
    expect(snapshot.supportsUndo).toBe(false);
  });

  it('should_fail_with_game_unknown_when_game_is_not_registered', async () => {
    // Arrange
    const { start } = setup();

    // Act / Assert
    await rejectsWith(start.execute({ gameId: 'hexa-nothing' }), 'game.unknown');
  });

  it('should_reject_level_when_it_belongs_to_another_game', async () => {
    // Arrange
    const { start } = setup();
    const level = { gameId: 'hexa-sort', levelId: 'sort-01', order: 1, version: 1, spec: {} };

    // Act / Assert
    await rejectsWith(start.execute({ gameId: 'fake-game', level }), 'level.wrongGame');
  });

  it('should_return_points_and_new_score_when_move_is_valid', async () => {
    // Arrange
    const { start, apply } = setup();
    const { sessionId } = await start.execute({ gameId: 'fake-game', seed: 1 });

    // Act
    const out = await apply.execute({ sessionId, move: move(0, 0) });

    // Assert
    expect(out.ok).toBe(true);
    expect(out.ok && out.points).toBe(1);
    expect(out.snapshot.score).toBe(1);
  });

  it('should_return_reason_and_same_score_when_move_is_invalid', async () => {
    // Arrange
    const { start, apply } = setup();
    const { sessionId } = await start.execute({ gameId: 'fake-game', seed: 1 });
    await apply.execute({ sessionId, move: move(0, 0) });

    // Act
    const out = await apply.execute({ sessionId, move: move(0, 0) });

    // Assert
    expect(!out.ok && out.reason).toBe('move.cellOccupied');
    expect(out.snapshot.score).toBe(1);
  });

  it('should_fail_with_history_unsupported_when_game_has_no_undo', async () => {
    // Arrange
    const { start, undo } = setup();
    const { sessionId } = await start.execute({ gameId: 'fake-game', seed: 1 });

    // Act / Assert
    await rejectsWith(undo.execute({ sessionId }), 'history.unsupported');
  });

  it('should_undo_and_redo_through_use_cases_when_game_supports_history', async () => {
    // Arrange
    const { start, apply, undo, redo } = setup(new FakeFactory('fake-game', () => new UndoRedoHistory<FakeState>()));
    const { sessionId } = await start.execute({ gameId: 'fake-game', seed: 1 });
    await apply.execute({ sessionId, move: move(0, 0) });

    // Act
    const undone = await undo.execute({ sessionId });
    const redone = await redo.execute({ sessionId });

    // Assert
    expect(undone.score).toBe(0);
    expect(undone.canRedo).toBe(true);
    expect(redone.score).toBe(1);
    expect(redone.canRedo).toBe(false);
  });

  it('should_fail_with_session_not_found_when_session_id_is_unknown', async () => {
    // Arrange
    const { apply } = setup();

    // Act / Assert
    await rejectsWith(apply.execute({ sessionId: 'nope', move: move(0, 0) }), 'session.notFound');
  });
});
