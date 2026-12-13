import { HexaFitTestAPI } from '../../../support/builders/HexaFitTestAPI';
import { HexaFitMother } from '../../../support/mothers/HexaFitMother';

describe('Hexa Fit rules', () => {
  it('should_start_with_empty_figure_and_par_equal_to_pieces_when_level_loads', () => {
    // Arrange
    const api = new HexaFitTestAPI().givenLevel(HexaFitMother.smallLevelSpec());

    // Act
    api.whenLoadingInitialState();

    // Assert
    api.thenInitialFigureShouldMatch({ cellCount: 3, par: 2 });
  });

  it('should_reject_place_with_cell_occupied_when_piece_overlaps_another', () => {
    // Arrange
    const api = new HexaFitTestAPI()
      .givenLevel(HexaFitMother.smallLevelSpec())
      .givenMoveApplied(HexaFitMother.placeP1());

    // Act
    api.whenValidating(HexaFitMother.placeP2({ q: 0, r: 1 }, 0));

    // Assert
    api.thenValidationReasonShouldBe('move.cellOccupied');
  });

  it('should_reject_place_with_outside_board_when_piece_leaves_figure', () => {
    // Arrange
    const api = new HexaFitTestAPI().givenLevel(HexaFitMother.smallLevelSpec());

    // Act
    api.whenValidating(HexaFitMother.placeP1({ q: 1, r: 0 }, 0));

    // Assert
    api.thenValidationReasonShouldBe('move.outsideBoard');
  });

  it('should_accept_place_when_rotated_piece_fits_inside_figure', () => {
    // Arrange
    const api = new HexaFitTestAPI().givenLevel(HexaFitMother.smallLevelSpec());

    // Act
    api.whenValidating(HexaFitMother.placeP1());

    // Assert
    api.thenValidationReasonShouldBe(null);
  });

  it('should_reject_place_when_piece_is_already_placed', () => {
    // Arrange
    const api = new HexaFitTestAPI()
      .givenLevel(HexaFitMother.smallLevelSpec())
      .givenMoveApplied(HexaFitMother.placeP2({ q: 1, r: 0 }, 0));

    // Act
    api.whenValidating(HexaFitMother.placeP2({ q: 0, r: 0 }, 0));

    // Assert
    api.thenValidationReasonShouldBe('move.pieceAlreadyPlaced');
  });

  it('should_reject_remove_when_piece_is_not_placed', () => {
    // Arrange
    const api = new HexaFitTestAPI().givenLevel(HexaFitMother.smallLevelSpec());

    // Act
    api.whenValidating(HexaFitMother.remove('p1'));

    // Assert
    api.thenValidationReasonShouldBe('move.pieceNotPlaced');
  });

  it('should_reject_move_when_piece_id_is_unknown', () => {
    // Arrange
    const api = new HexaFitTestAPI().givenLevel(HexaFitMother.smallLevelSpec());

    // Act
    api.whenValidating(HexaFitMother.rotate('nope'));

    // Assert
    api.thenValidationReasonShouldBe('move.noPiece');
  });

  it('should_reject_place_when_rotation_is_not_between_0_and_5', () => {
    // Arrange
    const api = new HexaFitTestAPI().givenLevel(HexaFitMother.smallLevelSpec());

    // Act
    api.whenValidating(HexaFitMother.invalidRotationPlace());

    // Assert
    api.thenValidationReasonShouldBe('move.invalidRotation');
  });

  it('should_fill_cells_with_piece_id_and_count_one_move_when_piece_is_placed', () => {
    // Arrange
    const api = new HexaFitTestAPI().givenLevel(HexaFitMother.smallLevelSpec());

    // Act
    api.whenPlayingMove(HexaFitMother.placeP1());

    // Assert
    api
      .thenCellShouldHoldPiece({ q: 0, r: 0 }, 'p1')
      .thenCellShouldHoldPiece({ q: 0, r: 1 }, 'p1')
      .thenCellShouldBeEmpty({ q: 1, r: 0 })
      .thenMoveCountShouldBe(1)
      .thenPreviousStateCellShouldRemainEmpty({ q: 0, r: 0 });
  });

  it('should_empty_cells_and_count_one_move_when_piece_is_removed', () => {
    // Arrange
    const api = new HexaFitTestAPI()
      .givenLevel(HexaFitMother.smallLevelSpec())
      .givenMoveApplied(HexaFitMother.placeP1());

    // Act
    api.whenPlayingMove(HexaFitMother.remove('p1'));

    // Assert
    api
      .thenCellShouldBeEmpty({ q: 0, r: 0 })
      .thenCellShouldBeEmpty({ q: 0, r: 1 })
      .thenPieceShouldNotBePlaced('p1')
      .thenMoveCountShouldBe(2);
  });

  it('should_change_orientation_without_counting_move_when_unplaced_piece_is_rotated', () => {
    // Arrange
    const api = new HexaFitTestAPI().givenLevel(HexaFitMother.smallLevelSpec());

    // Act
    api.whenPlayingMove(HexaFitMother.rotate('p1'));

    // Assert
    api.thenPieceOrientationShouldBe('p1', 1).thenMoveCountShouldBe(0);
  });

  it('should_rotate_placed_piece_around_anchor_when_rotated_piece_fits', () => {
    // Arrange
    const api = new HexaFitTestAPI()
      .givenLevel(HexaFitMother.smallLevelSpec())
      .givenMoveApplied(HexaFitMother.placeP1({ q: 0, r: 0 }, 0));

    // Act
    api.whenPlayingMove(HexaFitMother.rotate('p1'));

    // Assert
    api
      .thenValidationReasonShouldBe(null)
      .thenCellShouldHoldPiece({ q: 0, r: 0 }, 'p1')
      .thenCellShouldHoldPiece({ q: 0, r: 1 }, 'p1')
      .thenCellShouldBeEmpty({ q: 1, r: 0 })
      .thenMoveCountShouldBe(1);
  });

  it('should_reject_rotate_when_rotated_placed_piece_leaves_figure', () => {
    // Arrange
    const api = new HexaFitTestAPI()
      .givenLevel(HexaFitMother.smallLevelSpec())
      .givenMoveApplied(HexaFitMother.placeP1());

    // Act
    api.whenValidating(HexaFitMother.rotate('p1'));

    // Assert
    api.thenValidationReasonShouldBe('move.outsideBoard');
  });

  it('should_emit_piece_rotated_when_rotate_is_resolved', () => {
    // Arrange
    const api = new HexaFitTestAPI().givenLevel(HexaFitMother.smallLevelSpec());

    // Act
    api.whenPlayingMove(HexaFitMother.rotate('p2'));

    // Assert
    api.thenResolvedEventsShouldEqual([{ type: 'PieceRotated' }]);
  });

  it('should_emit_no_event_when_place_is_resolved', () => {
    // Arrange
    const api = new HexaFitTestAPI().givenLevel(HexaFitMother.smallLevelSpec());

    // Act
    api.whenPlayingMove(HexaFitMother.placeP1());

    // Assert
    api.thenResolvedEventsShouldEqual([]);
  });

  it('should_report_victory_when_every_figure_cell_is_covered', () => {
    // Arrange
    const api = new HexaFitTestAPI()
      .givenLevel(HexaFitMother.smallLevelSpec())
      .givenMoveApplied(HexaFitMother.placeP1());

    // Act
    api.whenPlayingMove(HexaFitMother.placeP2({ q: 1, r: 0 }, 0));

    // Assert
    api.thenOutcomeShouldTransitionTo('playing', 'victory');
  });

  it('should_record_elapsed_time_since_start_when_move_is_applied', () => {
    // Arrange
    const api = new HexaFitTestAPI()
      .givenLevel(HexaFitMother.smallLevelSpec(), 1_000)
      .givenClockAdvancedBy(12_500);

    // Act
    api.whenPlayingMove(HexaFitMother.placeP1());

    // Assert
    api.thenElapsedMsShouldBe(12_500);
  });
});
