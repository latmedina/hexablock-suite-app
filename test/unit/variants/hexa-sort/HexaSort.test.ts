import { HexaSortTestAPI } from '../../../support/builders/HexaSortTestAPI';
import { HexaSortMother } from '../../../support/mothers/HexaSortMother';

describe('Hexa Sort variant (GAME-03 / #49)', () => {
  it('should_create_19_cell_board_and_no_undo_when_factory_creates_default_engine', () => {
    // Arrange & Act
    const api = new HexaSortTestAPI().givenDefaultEngine(42);

    // Assert
    api.thenDefaultBoardShouldMatchSpec();
  });

  it('should_unlock_next_level_and_keep_best_score_when_recording_sort_progress', () => {
    // Arrange
    const api = new HexaSortTestAPI();

    // Act
    api.whenRecordingProgressAndLowerRetry('sort-01', 400, 250);

    // Assert
    api.thenProgressShouldKeepBestScoreAndUnlockNextLevel(400);
  });

  it('should_reject_move_and_keep_state_and_rng_unchanged_when_cell_is_occupied', () => {
    // Arrange
    const api = new HexaSortTestAPI().givenScriptedScenario(
      HexaSortMother.occupiedCenterScenario(),
    );

    // Act
    api.whenPlacingStackAt({ q: 0, r: 0 });

    // Assert
    api.thenMoveShouldBeRejectedWithUnchangedState('move.cellOccupied');
  });

  it('should_reject_move_and_keep_state_and_rng_unchanged_when_cell_is_outside_board', () => {
    // Arrange
    const api = new HexaSortTestAPI().givenScriptedScenario(
      HexaSortMother.occupiedCenterScenario(),
    );

    // Act
    api.whenPlacingStackAt({ q: 5, r: 0 });

    // Assert
    api.thenMoveShouldBeRejectedWithUnchangedState('move.outsideBoard');
  });

  it('should_transfer_top_run_to_neighbour_holding_more_matching_tiles_when_placed', () => {
    // Arrange
    const api = new HexaSortTestAPI().givenScriptedScenario(
      HexaSortMother.largerNeighbourTransferScenario(),
    );

    // Act
    api.whenPlacingStackAt({ q: 0, r: 0 });

    // Assert
    api
      .thenMoveShouldSucceed()
      .thenCellShouldContain({ q: 0, r: 0 }, ['blue'])
      .thenCellShouldContain(
        { q: 1, r: 0 },
        HexaSortMother.uniformStack('red', 6),
      );
  });

  it('should_transfer_top_run_into_placed_cell_when_top_run_lengths_tie', () => {
    // Arrange
    const api = new HexaSortTestAPI().givenScriptedScenario(
      HexaSortMother.tiedTopRunScenario(),
    );

    // Act
    api.whenPlacingStackAt({ q: 0, r: 0 });

    // Assert
    api
      .thenMoveShouldSucceed()
      .thenCellShouldContain(
        { q: 0, r: 0 },
        HexaSortMother.uniformStack('red', 4),
      )
      .thenCellShouldContain({ q: 1, r: 0 }, ['blue']);
  });

  it('should_visit_neighbours_in_e_ne_nw_w_sw_se_order_when_multiple_neighbours_match', () => {
    // Arrange
    const api = new HexaSortTestAPI().givenScriptedScenario(
      HexaSortMother.neighbourVisitOrderScenario(),
    );

    // Act
    api.whenPlacingStackAt({ q: 0, r: 0 });

    // Assert
    api
      .thenMoveShouldSucceed()
      .thenCellShouldBeEmpty({ q: 0, r: 0 })
      .thenCellShouldContain(
        { q: 1, r: 0 },
        HexaSortMother.uniformStack('red', 5),
      )
      .thenCellShouldContain(
        { q: 1, r: -1 },
        HexaSortMother.uniformStack('blue', 5),
      )
      .thenCellShouldContain(
        { q: -1, r: 0 },
        HexaSortMother.uniformStack('blue', 4),
      );
  });

  it('should_remove_entire_top_run_and_increment_goal_when_run_reaches_ten_or_more', () => {
    // Arrange
    const api = new HexaSortTestAPI().givenScriptedScenario(
      HexaSortMother.clearAtTenScenario(),
    );

    // Act
    api.whenPlacingStackAt({ q: 0, r: 0 });

    // Assert
    api
      .thenMoveShouldSucceed()
      .thenScoreAndGoalsShouldBe(120, 1)
      .thenCellShouldBeEmpty({ q: 0, r: 0 })
      .thenCellShouldContain({ q: 1, r: 0 }, ['blue', 'blue'])
      .thenResultShouldEmitEvent({
        type: 'StackCleared',
        color: 'red',
        size: 12,
      });
  });

  it('should_resolve_chained_cascade_and_multiply_score_by_depth_when_clear_uncovers_matching_colour', () => {
    // Arrange
    const api = new HexaSortTestAPI().givenScriptedScenario(
      HexaSortMother.chainedCascadeVictoryScenario(),
    );

    // Act
    api.whenPlacingStackAt({ q: 0, r: 0 });

    // Assert
    api
      .thenMoveShouldSucceed()
      .thenScoreAndGoalsShouldBe(320, 2)
      .thenOutcomeShouldBe('victory')
      .thenCellShouldBeEmpty({ q: 0, r: 0 })
      .thenCellShouldBeEmpty({ q: 1, r: 0 })
      .thenCellShouldBeEmpty({ q: 0, r: 1 })
      .thenObservedEventsShouldInclude({ type: 'Victory' });
  });

  it('should_terminate_deterministically_with_stable_board_when_running_dense_seeded_game', () => {
    // Arrange
    const api = new HexaSortTestAPI();

    // Act
    api.whenRunningDenseSeededGameTwice(2026, 25);

    // Assert
    api.thenReplaysShouldBeIdenticalAndStable();
  });

  it('should_report_defeat_when_board_becomes_full_without_reaching_goals', () => {
    // Arrange
    const api = new HexaSortTestAPI().givenScriptedScenario(
      HexaSortMother.fullBoardDefeatScenario(),
    );

    // Act
    api.whenPlacingStackAt({ q: 1, r: 0 });

    // Assert
    api
      .thenMoveShouldSucceed()
      .thenOutcomeShouldBe('defeat')
      .thenResultShouldEmitEvent({ type: 'GameOver' });
  });

  it('should_continue_playing_when_last_empty_cell_clears_and_frees_space', () => {
    // Arrange
    const api = new HexaSortTestAPI().givenScriptedScenario(
      HexaSortMother.lastCellClearSurvivalScenario(),
    );

    // Act
    api.whenPlacingStackAt({ q: 1, r: 0 });

    // Assert
    api
      .thenMoveShouldSucceed()
      .thenScoreAndGoalsShouldBe(100, 1)
      .thenCellShouldBeEmpty({ q: 0, r: 0 })
      .thenCellShouldBeEmpty({ q: 1, r: 0 })
      .thenOutcomeShouldBe('playing');
  });

  it('should_draw_reproducible_stacks_of_2_to_6_tiles_and_1_to_3_colours_when_using_stack_tray_source', () => {
    // Arrange
    const api = new HexaSortTestAPI();

    // Act
    api.whenDrawingTwoSeededBatches(['red', 'blue', 'green', 'yellow'], 1101, 20);

    // Assert
    api.thenSeededBatchesShouldBeReproducibleAndBounded();
  });

  it('should_load_level_spec_with_blocked_cells_when_using_factory', () => {
    // Arrange
    const api = new HexaSortTestAPI();

    // Act
    api.whenCreatingEngineForLevel(HexaSortMother.levelWithBlockedCenter());

    // Assert
    api
      .thenBlockedLevelShouldBeLoaded(18, { q: 0, r: 0 }, 2)
      .thenCellShouldContain({ q: 1, r: 0 }, ['red', 'red']);
  });

  it('should_reject_mismatched_game_id_when_loading_level_through_factory', () => {
    // Arrange
    const api = new HexaSortTestAPI();

    // Act
    api.whenCreatingEngineForLevel(HexaSortMother.wrongGameLevel());

    // Assert
    api.thenItShouldFailWith(RangeError);
  });

  it('should_keep_previous_stack_immutable_when_splitting_or_appending_runs', () => {
    // Arrange
    const api = new HexaSortTestAPI();

    // Act
    api.whenSplittingAndAppendingStack(
      HexaSortMother.mixedStack(['blue', 'red', 'red']),
      HexaSortMother.uniformStack('red', 1),
    );

    // Assert
    api.thenStackOperationsShouldBeImmutable({
      original: ['blue', 'red', 'red'],
      splitColor: 'red',
      splitRun: ['red', 'red'],
      splitRemaining: ['blue'],
      appended: ['blue', 'red', 'red', 'red'],
    });
  });
});
