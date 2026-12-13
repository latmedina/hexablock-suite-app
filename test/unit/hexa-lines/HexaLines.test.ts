import { HexaLinesTestAPI } from '../../support/builders/HexaLinesTestAPI';
import { HexaLinesMother } from '../../support/mothers/HexaLinesMother';

describe('Hexa Lines', () => {
  it('should_start_with_61_empty_cells_and_three_pieces_when_game_begins', () => {
    // Arrange
    const api = new HexaLinesTestAPI().givenRules(42);

    // Act
    api.whenCreatingInitialState();

    // Assert
    api.thenInitialStateShouldBeValid();
  });

  it('should_reject_move_when_piece_overlaps_a_filled_cell', () => {
    // Arrange
    const api = new HexaLinesTestAPI().givenState(
      HexaLinesMother.overlappingCellState(),
    );

    // Act
    api.whenValidating({ pieceIndex: 0, anchor: { q: 0, r: 0 } });

    // Assert
    api.thenValidationReasonShouldBe('move.pieceDoesNotFit');
  });

  it('should_reject_move_when_piece_would_leave_the_board', () => {
    // Arrange
    const api = new HexaLinesTestAPI().givenState(
      HexaLinesMother.outOfBoundsPieceState(),
    );

    // Act
    api.whenValidating({ pieceIndex: 0, anchor: { q: 2, r: 0 } });

    // Assert
    api.thenValidationReasonShouldBe('move.pieceDoesNotFit');
  });

  it('should_reject_move_when_tray_slot_is_already_used', () => {
    // Arrange
    const api = new HexaLinesTestAPI().givenState(
      HexaLinesMother.usedFirstSlotState(),
    );

    // Act
    api.whenValidating({ pieceIndex: 0, anchor: { q: 0, r: 0 } });

    // Assert
    api.thenValidationReasonShouldBe('move.noPiece');
  });

  it('should_clear_three_lines_when_piece_completes_all_axes', () => {
    // Arrange
    const api = new HexaLinesTestAPI().givenState(
      HexaLinesMother.threeAxesReadyToClearState(),
    );

    // Act
    api.whenPlayingTurn({ pieceIndex: 0, anchor: { q: 0, r: 0 } });

    // Assert
    api
      .thenResolvedEventsShouldEqual([{ type: 'LineCleared', lines: 3, cells: 25 }])
      .thenBoardShouldBeCompletelyEmpty()
      .thenStreakAndScoreShouldBe(1, 751);
  });

  it('should_score_344_when_two_lines_clear_on_third_streak_turn', () => {
    // Arrange
    const api = new HexaLinesTestAPI();

    // Act
    api.whenScoring(HexaLinesMother.thirdStreakScoringState(), [
      { type: 'LineCleared', lines: 2, cells: 15 },
    ]);

    // Assert
    api.thenScoreShouldBe(344);
  });

  it('should_reset_streak_and_score_only_placed_cells_when_no_line_is_completed', () => {
    // Arrange
    const api = new HexaLinesTestAPI().givenState(
      HexaLinesMother.streakResetState(),
    );

    // Act
    api.whenPlayingTurn({ pieceIndex: 0, anchor: { q: -1, r: 0 } });

    // Assert
    api
      .thenResolvedEventsShouldEqual([])
      .thenStreakAndScoreShouldBe(0, 3);
  });

  it('should_refill_the_tray_when_the_last_piece_is_used', () => {
    // Arrange
    const api = new HexaLinesTestAPI().givenState(
      HexaLinesMother.lastTrayPieceState(),
      5,
    );

    // Act
    api.whenApplyingOnly({ pieceIndex: 2, anchor: { q: 0, r: 0 } });

    // Assert
    api.thenTrayShouldBeRefilledWithNewRng();
  });

  it('should_end_in_defeat_when_no_tray_piece_fits', () => {
    // Arrange
    const api = new HexaLinesTestAPI().givenState(
      HexaLinesMother.noPieceFitsDefeatState(),
    );

    // Act
    api.whenEvaluatingOutcome();

    // Assert
    api.thenOutcomeShouldBe('defeat');
  });

  it('should_keep_playing_when_one_tray_piece_still_fits', () => {
    // Arrange
    const api = new HexaLinesTestAPI().givenState(
      HexaLinesMother.onePieceFitsState(),
    );

    // Act
    api.whenEvaluatingOutcome();

    // Assert
    api.thenOutcomeShouldBe('playing');
  });

  it('should_deal_the_same_trays_when_seed_is_the_same', () => {
    // Arrange
    const api = new HexaLinesTestAPI();

    // Act
    api.whenDealingTwoSeededTrays(99);

    // Assert
    api.thenDealtTraysShouldBeIdentical();
  });

  it('should_add_turn_points_to_score_when_played_through_the_engine', () => {
    // Arrange
    const api = new HexaLinesTestAPI();

    // Act
    api.whenPlayingFirstPieceThroughEngine(3, { q: -2, r: 0 });

    // Assert
    api.thenEngineMoveShouldAddPieceSizeWithoutUndo();
  });

  it('should_only_offer_connected_pieces_of_one_to_five_cells_when_catalog_is_read', () => {
    // Arrange & Act
    const api = new HexaLinesTestAPI();

    // Assert
    api.thenAllCatalogShapesShouldBeConnectedPolyhexes();
  });
});
