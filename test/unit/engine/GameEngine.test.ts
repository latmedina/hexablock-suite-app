import { GameEngineTestAPI } from '../../support/builders/GameEngineTestAPI';
import { GameEngineMother } from '../../support/mothers/GameEngineMother';

describe('GameEngine with a fake variant', () => {
  it('should_apply_move_score_and_notify_when_move_is_valid', () => {
    // Arrange
    const api = new GameEngineTestAPI().givenEngine().givenSubscribedObserver();

    // Act
    api.whenPlayingMove(GameEngineMother.ringMove(0));

    // Assert
    api
      .thenMoveShouldSucceed()
      .thenBoardCellShouldEqual(GameEngineMother.ringCoord(0), { label: 'c0' })
      .thenScoreShouldBe(1)
      .thenObservedEventTypesShouldBe(['MoveApplied', 'ScoreChanged']);
  });

  it('should_keep_state_untouched_when_move_is_invalid', () => {
    // Arrange
    const api = new GameEngineTestAPI()
      .givenEngine({ history: GameEngineMother.unlimitedUndoRedoHistory() })
      .givenMovesPlayed([GameEngineMother.ringMove(0)])
      .givenStateCheckpoint();

    // Act
    api.whenPlayingMove(GameEngineMother.ringMove(0));

    // Assert
    api
      .thenMoveShouldBeRejectedWith('move.cellOccupied')
      .thenStateShouldMatchCheckpoint();
    api.whenUndoingTimes(1).thenPlacedCountShouldBe(0);
  });

  it('should_run_resolution_and_publish_rule_events_when_board_fills', () => {
    // Arrange
    const api = new GameEngineTestAPI()
      .givenEngine()
      .givenMovesPlayed(GameEngineMother.firstSixRingMoves());

    // Act
    api.whenPlayingMove(GameEngineMother.ringMove(6));

    // Assert
    api
      .thenLastPointsAndEventsShouldBe(71, [
        'LineCleared',
        'MoveApplied',
        'ScoreChanged',
      ])
      .thenAllCellsShouldBeEmpty(GameEngineMother.allRingCoords());
  });

  it('should_reject_moves_when_game_is_already_won', () => {
    // Arrange
    const api = new GameEngineTestAPI()
      .givenEngine({ winTarget: 2 })
      .givenMovesPlayed([
        GameEngineMother.ringMove(0),
        GameEngineMother.ringMove(1),
      ]);

    // Act
    api.whenPlayingMove(GameEngineMother.ringMove(2));

    // Assert
    api
      .thenOutcomeShouldBe('victory')
      .thenMoveShouldBeRejectedWith('move.gameFinished');
  });

  it('should_expose_no_undo_or_redo_when_history_is_disabled', () => {
    // Arrange
    const api = new GameEngineTestAPI().givenEngine();

    // Act
    api.whenReadingCapabilities();

    // Assert
    api.thenHistoryCapabilitiesShouldBe({ hasUndo: false, hasRedo: false });
  });

  it('should_undo_only_the_last_move_when_history_limit_is_one', () => {
    // Arrange
    const api = new GameEngineTestAPI()
      .givenEngine({ history: GameEngineMother.singleUndoHistory() })
      .givenMovesPlayed([
        GameEngineMother.ringMove(0),
        GameEngineMother.ringMove(1),
      ]);

    // Act
    api.whenUndoingTimes(2);

    // Assert
    api
      .thenPlacedCountShouldBe(1)
      .thenHistoryCapabilitiesShouldBe({ hasRedo: false, canUndo: false });
  });

  it('should_redo_undone_move_when_history_supports_redo', () => {
    // Arrange
    const api = new GameEngineTestAPI()
      .givenEngine({ history: GameEngineMother.unlimitedUndoRedoHistory() })
      .givenMovesPlayed([GameEngineMother.ringMove(0)])
      .givenStateCheckpoint()
      .givenUndoneOnce();

    // Act
    api.whenRedoingOnce();

    // Assert
    api.thenStateShouldMatchCheckpoint();
  });

  it('should_discard_redo_branch_when_new_move_follows_undo', () => {
    // Arrange
    const api = new GameEngineTestAPI()
      .givenEngine({ history: GameEngineMother.unlimitedUndoRedoHistory() })
      .givenMovesPlayed([GameEngineMother.ringMove(0)])
      .givenUndoneOnce();

    // Act
    api.whenPlayingMove(GameEngineMother.ringMove(1));

    // Assert
    api
      .thenHistoryCapabilitiesShouldBe({ canRedo: false })
      .thenBoardCellShouldBeEmpty(GameEngineMother.ringCoord(0));
  });

  it('should_reset_board_and_history_when_game_restarts', () => {
    // Arrange
    const api = new GameEngineTestAPI()
      .givenEngine({ history: GameEngineMother.unlimitedUndoRedoHistory() })
      .givenMovesPlayed([GameEngineMother.ringMove(0)]);

    // Act
    api.whenRestarting();

    // Assert
    api
      .thenPlacedCountShouldBe(0)
      .thenHistoryCapabilitiesShouldBe({ canUndo: false });
  });

  it('should_stop_notifying_when_observer_unsubscribes', () => {
    // Arrange
    const api = new GameEngineTestAPI()
      .givenEngine()
      .givenSubscribedObserver()
      .givenObserverUnsubscribed();

    // Act
    api.whenPlayingMove(GameEngineMother.ringMove(0));

    // Assert
    api.thenObservedEventTypesShouldBe([]);
  });
});
