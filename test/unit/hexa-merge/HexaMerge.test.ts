import { HexaMergeTestAPI } from '../../support/builders/HexaMergeTestAPI';
import { HexaMergeMother } from '../../support/mothers/HexaMergeMother';

describe('Hexa Merge', () => {
  it('should_merge_each_tile_only_once_when_three_tiles_slide_east', () => {
    // Arrange
    const api = new HexaMergeTestAPI().givenBoard(
      HexaMergeMother.threeTilesEastRow(),
    );

    // Act
    api.whenSliding('E');

    // Assert
    api.thenSlideBoardShouldHave({
      cells: [[2, 0, 4], [1, 0, 4]],
      totalTiles: 2,
      mergedValues: [4],
    });
  });

  it('should_make_two_pairs_when_four_equal_tiles_slide_west', () => {
    // Arrange
    const api = new HexaMergeTestAPI().givenBoard(
      HexaMergeMother.fourEqualTilesRow(),
    );

    // Act
    api.whenSliding('W');

    // Assert
    api.thenSlideBoardShouldHave({
      cells: [[-2, 0, 4], [-1, 0, 4]],
      totalTiles: 2,
    });
  });

  it('should_reach_the_edge_in_every_direction_when_a_single_tile_slides', () => {
    // Arrange
    const api = new HexaMergeTestAPI();

    // Act
    api.whenSlidingCenterTileInEveryDirection(() =>
      HexaMergeMother.singleCenterTile(8),
    );

    // Assert
    api.thenEveryDirectionShouldReachItsEdgeWith(8);
  });

  it('should_reject_move_when_slide_changes_nothing', () => {
    // Arrange
    const api = new HexaMergeTestAPI()
      .givenRules(1)
      .givenBoard(HexaMergeMother.singleEastEdgeTile());

    // Act
    api.whenValidatingSlide('E');

    // Assert
    api.thenValidationReasonShouldBe('move.noChange');
  });

  it('should_spawn_exactly_one_two_or_four_when_move_is_valid', () => {
    // Arrange
    const api = new HexaMergeTestAPI()
      .givenRules(11)
      .givenBoard(HexaMergeMother.singleCenterTile(2));

    // Act
    api.whenApplyingAndResolvingSpawn('E');

    // Assert
    api.thenExactlyOneNewTwoOrFourShouldSpawn();
  });

  it('should_keep_board_and_generator_untouched_when_move_is_rejected', () => {
    // Arrange
    const api = new HexaMergeTestAPI();

    // Act
    api.whenPlayingBlockedMoveThroughEngine(11);

    // Assert
    api.thenRejectedMoveShouldLeaveStateUntouched();
  });

  it('should_produce_the_same_game_when_seed_and_moves_are_the_same', () => {
    // Arrange
    const api = new HexaMergeTestAPI();

    // Act
    api.whenReplayingSeededGames(2026, ['E', 'SW', 'NW', 'W', 'SE', 'NE', 'E', 'W']);

    // Assert
    api.thenReplayedGamesShouldBeIdentical();
  });

  it('should_restore_board_score_and_generator_when_last_move_is_undone', () => {
    // Arrange
    const api = new HexaMergeTestAPI();

    // Act
    api.whenPlayingAndUndoingLastMove(5);

    // Assert
    api.thenUndoShouldRestoreExactInitialStateWithoutRedo();
  });

  it('should_announce_target_once_and_keep_playing_when_target_tile_appears', () => {
    // Arrange
    const api = new HexaMergeTestAPI().givenRules(1, 4);

    // Act
    api.whenReachingTargetTwice(() => HexaMergeMother.pairReadyToMerge());

    // Assert
    api.thenTargetShouldBeAnnouncedOnceWhileKeepingPlay(4);
  });

  it('should_end_in_defeat_when_board_is_full_and_no_neighbours_match', () => {
    // Arrange
    const api = new HexaMergeTestAPI()
      .givenRules(1)
      .givenBoard(HexaMergeMother.fullBoardWithNoMatchingNeighbours());

    // Act
    api.whenEvaluatingBoardOutcome();

    // Assert
    api.thenOutcomeShouldBe('defeat');
  });

  it('should_score_the_sum_of_merged_values_when_two_merges_happen', () => {
    // Arrange
    const api = new HexaMergeTestAPI();

    // Act
    api.whenScoringMergeEvents([
      { type: 'TileMerged', value: 8 },
      { type: 'TileMerged', value: 4 },
    ]);

    // Assert
    api.thenScoreShouldBe(12);
  });

  it('should_refuse_a_tile_when_value_is_not_a_power_of_two', () => {
    // Arrange
    const api = new HexaMergeTestAPI();

    // Act
    api.whenCreatingTile(6);

    // Assert
    api.thenTileCreationShouldFail();
  });
});
