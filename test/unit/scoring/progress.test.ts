import { HighScoreProgress, LevelProgress } from '../../../src/domain/scoring/progress';

describe('progress models', () => {
  it('should_keep_the_best_score_when_a_worse_run_is_recorded', () => {
    // Arrange
    const model = new HighScoreProgress();

    // Act
    const kept = model.record({ gameId: 'hexa-lines', score: 900 }, { gameId: 'hexa-lines', score: 300 });

    // Assert
    expect(kept.score).toBe(900);
  });

  it('should_keep_best_score_and_best_stars_separately_when_level_is_replayed', () => {
    // Arrange
    const model = new LevelProgress();

    // Act
    const kept = model.record(
      { gameId: 'hexa-fit', levelId: 'fit-03', score: 500, stars: 3 },
      { gameId: 'hexa-fit', levelId: 'fit-03', score: 860, stars: 2 },
    );

    // Assert
    expect(kept.score).toBe(860);
    expect(kept.stars).toBe(3);
  });

  it('should_unlock_next_level_only_when_previous_level_is_completed', () => {
    // Arrange
    const model = new LevelProgress();
    const done = [{ gameId: 'hexa-sort', levelId: 'sort-01', score: 100 }];

    // Act / Assert
    expect(model.isUnlocked('sort-01', [])).toBe(true);
    expect(model.isUnlocked('sort-02', done)).toBe(true);
    expect(model.isUnlocked('sort-03', done)).toBe(false);
  });
});
