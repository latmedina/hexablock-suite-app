import { LocalProgressTestAPI } from '../support/builders/LocalProgressTestAPI';
import { ProgressMother } from '../support/mothers/ProgressMother';

describe('Local progress persistence (DATA-01 / #51)', () => {
  it('should_survive_app_restart_when_recreating_repository_over_same_storage', async () => {
    // Arrange
    const api = await new LocalProgressTestAPI().givenSavedProgress([
      ProgressMother.linesScore(3440),
      ProgressMother.fitLevel('fit-01', 860, 2),
    ]);

    // Act
    api.whenRestartingApp();
    await api.whenLoadingAllForGame('hexa-lines');

    // Assert
    api.thenLoadedProgressShouldEqual([ProgressMother.linesScore(3440)]);
    await api.whenLoadingAllForGame('hexa-fit');
    api.thenLoadedProgressShouldEqual([
      ProgressMother.fitLevel('fit-01', 860, 2),
    ]);
  });

  it('should_keep_highest_score_for_endless_games_when_saving_lines_and_merge_progress', async () => {
    // Arrange
    const api = await new LocalProgressTestAPI().givenSavedProgress([
      ProgressMother.linesScore(4500),
      ProgressMother.mergeScore(2048),
    ]);

    // Act
    await api.whenSaving(ProgressMother.linesScore(1200));
    api.thenReturnedSnapshotShouldEqual(ProgressMother.linesScore(4500));
    await api.whenSaving(ProgressMother.mergeScore(8192));

    // Assert
    api.thenReturnedSnapshotShouldEqual(ProgressMother.mergeScore(8192));
    await api.thenStoredEntryShouldEqual(
      'hexa-lines',
      ProgressMother.linesScore(4500),
    );
    await api.thenStoredEntryShouldEqual(
      'hexa-merge',
      ProgressMother.mergeScore(8192),
    );
  });

  it('should_keep_best_score_and_best_stars_separately_per_level_when_saving_fit_and_sort_progress', async () => {
    // Arrange
    const api = await new LocalProgressTestAPI().givenSavedProgress([
      ProgressMother.fitLevel('fit-01', 900, 2),
      ProgressMother.sortLevel('sort-01', 320),
      ProgressMother.sortLevel('sort-02', 540),
    ]);

    // Act
    await api.whenSaving(ProgressMother.fitLevel('fit-01', 750, 3));

    // Assert
    api.thenReturnedSnapshotShouldEqual(
      ProgressMother.fitLevel('fit-01', 900, 3),
    );
    await api.thenAllStoredEntriesShouldEqual('hexa-sort', [
      ProgressMother.sortLevel('sort-01', 320),
      ProgressMother.sortLevel('sort-02', 540),
    ]);
  });

  it('should_isolate_progress_by_game_id_when_multiple_games_save_same_level_id', async () => {
    // Arrange
    const api = new LocalProgressTestAPI();

    // Act
    await api.whenSaving(ProgressMother.fitLevel('level-01', 950, 3));
    await api.whenSaving(ProgressMother.sortLevel('level-01', 210));

    // Assert
    await api.thenStoredEntryShouldEqual(
      'hexa-fit',
      ProgressMother.fitLevel('level-01', 950, 3),
      'level-01',
    );
    await api.thenStoredEntryShouldEqual(
      'hexa-sort',
      ProgressMother.sortLevel('level-01', 210),
      'level-01',
    );
  });

  it('should_recover_gracefully_when_stored_json_is_corrupted', async () => {
    // Arrange
    const api = await new LocalProgressTestAPI().givenCorruptedStorageBucket(
      'hexa-lines',
    );

    // Act
    await api.whenLoadingAllForGame('hexa-lines');
    api.thenLoadedProgressShouldEqual([]);
    await api.whenSaving(ProgressMother.linesScore(777));

    // Assert
    await api.thenStoredEntryShouldEqual(
      'hexa-lines',
      ProgressMother.linesScore(777),
    );
  });

  it('should_reject_invalid_progress_snapshot_when_game_id_is_empty', async () => {
    // Arrange
    const api = new LocalProgressTestAPI();

    // Act
    await api.whenSaving(ProgressMother.emptyGameId());

    // Assert
    api.thenItShouldFailWithApplicationError();
  });

  it('should_reject_invalid_progress_snapshot_when_score_is_negative', async () => {
    // Arrange
    const api = new LocalProgressTestAPI();

    // Act
    await api.whenSaving(ProgressMother.negativeScore());

    // Assert
    api.thenItShouldFailWithApplicationError();
  });

  it('should_reject_invalid_progress_snapshot_when_stars_exceed_maximum', async () => {
    // Arrange
    const api = new LocalProgressTestAPI();

    // Act
    await api.whenSaving(ProgressMother.outOfRangeStars());

    // Assert
    api.thenItShouldFailWithApplicationError();
  });
});
