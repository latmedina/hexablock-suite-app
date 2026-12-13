import { GameUseCasesTestAPI } from '../../support/builders/GameUseCasesTestAPI';
import { GameUseCasesMother } from '../../support/mothers/GameUseCasesMother';

describe('generic game use cases with a fake variant', () => {
  it('should_start_a_playing_session_when_game_is_registered', async () => {
    // Arrange
    const api = new GameUseCasesTestAPI();

    // Act
    await api.whenStartingGame(GameUseCasesMother.startFakeGame(7));

    // Assert
    api.thenStartedSessionShouldMatch({
      sessionId: 'id-0',
      outcome: 'playing',
      score: 0,
      supportsUndo: false,
    });
  });

  it('should_fail_with_game_unknown_when_game_is_not_registered', async () => {
    // Arrange
    const api = new GameUseCasesTestAPI();

    // Act
    await api.whenStartingGame(GameUseCasesMother.startUnknownGame());

    // Assert
    api.thenItShouldFailWithAppCode('game.unknown');
  });

  it('should_reject_level_when_it_belongs_to_another_game', async () => {
    // Arrange
    const api = new GameUseCasesTestAPI();

    // Act
    await api.whenStartingGame(GameUseCasesMother.startWithWrongGameLevel());

    // Assert
    api.thenItShouldFailWithAppCode('level.wrongGame');
  });

  it('should_return_points_and_new_score_when_move_is_valid', async () => {
    // Arrange
    const api = await new GameUseCasesTestAPI().givenStartedSession(
      GameUseCasesMother.startFakeGame(1),
    );

    // Act
    await api.whenApplyingMove(GameUseCasesMother.moveAt(0, 0));

    // Assert
    api.thenMoveShouldSucceedWith(1, 1);
  });

  it('should_return_reason_and_same_score_when_move_is_invalid', async () => {
    // Arrange
    const api = await new GameUseCasesTestAPI().givenStartedSession(
      GameUseCasesMother.startFakeGame(1),
    );
    await api.givenMoveApplied(GameUseCasesMother.moveAt(0, 0));

    // Act
    await api.whenApplyingMove(GameUseCasesMother.moveAt(0, 0));

    // Assert
    api.thenMoveShouldBeRejectedWith('move.cellOccupied', 1);
  });

  it('should_fail_with_history_unsupported_when_game_has_no_undo', async () => {
    // Arrange
    const api = await new GameUseCasesTestAPI().givenStartedSession(
      GameUseCasesMother.startFakeGame(1),
    );

    // Act
    await api.whenUndoing();

    // Assert
    api.thenItShouldFailWithAppCode('history.unsupported');
  });

  it('should_undo_and_redo_through_use_cases_when_game_supports_history', async () => {
    // Arrange
    const api = await new GameUseCasesTestAPI()
      .givenUndoRedoVariant()
      .givenStartedSession(GameUseCasesMother.startFakeGame(1));
    await api.givenMoveApplied(GameUseCasesMother.moveAt(0, 0));

    // Act
    await api.whenUndoingAndRedoing();

    // Assert
    api.thenUndoAndRedoShouldRestoreScore(0, 1);
  });

  it('should_fail_with_session_not_found_when_session_id_is_unknown', async () => {
    // Arrange
    const api = new GameUseCasesTestAPI();

    // Act
    await api.whenApplyingMove(GameUseCasesMother.moveAt(0, 0), 'nope');

    // Assert
    api.thenItShouldFailWithAppCode('session.notFound');
  });
});
