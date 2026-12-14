import { GameProgressUseCasesTestAPI } from '../../support/builders/GameProgressUseCasesTestAPI';
import { GameProgressMother } from '../../support/mothers/GameProgressMother';

describe('RecordGameResultUseCase and GetGameProgressUseCase (DATA-01, UI-01)', () => {
  it('should_lock_every_level_but_the_first_when_nothing_was_played', async () => {
    // Arrange
    const api = new GameProgressUseCasesTestAPI();

    // Act
    await api.whenLoadingProgress('hexa-fit', GameProgressMother.fitLevelIds());

    // Assert
    api.thenOnlyLevelsShouldBeUnlocked([GameProgressMother.firstFitLevelId()]);
  });

  it('should_save_three_stars_and_unlock_the_next_level_when_a_fit_level_is_won_at_par', async () => {
    // Arrange
    const api = new GameProgressUseCasesTestAPI();

    // Act
    await api.whenWinningAndRecordingFitLevel(
      GameProgressMother.firstFitLevelId(),
      GameProgressMother.fitLevelIds(),
    );

    // Assert
    api.thenFitLevelShouldBeCompletedWithStarsAndUnlockNext('fit-01', 3, 'fit-02');
  });

  it('should_record_nothing_when_a_level_is_left_before_winning', async () => {
    // Arrange
    const api = await new GameProgressUseCasesTestAPI().givenStartedFitLevel(
      GameProgressMother.firstFitLevelId(),
    );

    // Act
    await api.whenRecordingActiveSessionAndLoadingProgress(
      'hexa-fit',
      GameProgressMother.fitLevelIds(),
    );

    // Assert
    api.thenNothingShouldHaveBeenRecorded();
  });

  it('should_keep_the_best_score_when_an_endless_game_ends_lower_than_the_record', async () => {
    // Arrange
    const api = await (
      await new GameProgressUseCasesTestAPI().givenSavedHighScore(
        'hexa-lines',
        GameProgressMother.existingLinesHighScore(),
      )
    ).givenEndlessGameWithOneMove(GameProgressMother.linesEndlessScenario());

    // Act
    await api.whenRecordingActiveSessionAndLoadingProgress('hexa-lines', []);

    // Assert
    api.thenEndlessHighScoreShouldRemain(
      GameProgressMother.existingLinesHighScore(),
    );
  });

  it('should_raise_the_record_when_an_endless_game_beats_it', async () => {
    // Arrange
    const api = await new GameProgressUseCasesTestAPI().givenEndlessGameWithOneMove(
      GameProgressMother.linesEndlessScenario(),
    );

    // Act
    await api.whenRecordingActiveSessionAndLoadingProgress('hexa-lines', []);

    // Assert
    api.thenEndlessHighScoreShouldMatchLastMove();
  });
});
