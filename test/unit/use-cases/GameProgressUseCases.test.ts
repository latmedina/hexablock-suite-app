import type { FitLevelSpec } from '../../../src/domain/variants/hexa-fit/HexaFitTypes';
import { createContainer } from '../../../src/main/container';

const quiet = { info: () => undefined, error: () => undefined };
const app = () => createContainer({ clock: { now: () => 0 }, logger: quiet });
const FIT_IDS = Array.from({ length: 15 }, (_, i) => `fit-${String(i + 1).padStart(2, '0')}`);

const winFitLevel = async (c: ReturnType<typeof app>, levelId: string) => {
  const level = await c.levels.get('hexa-fit', levelId);
  if (level === undefined) throw new Error(`${levelId} should be bundled`);
  const game = await c.startGame.execute({ gameId: 'hexa-fit', level });
  for (const step of (level.spec as FitLevelSpec).solution) {
    await c.applyMove.execute({ sessionId: game.sessionId, move: { type: 'place', ...step } });
  }
  return c.recordResult.execute({ sessionId: game.sessionId });
};

describe('RecordGameResultUseCase and GetGameProgressUseCase (DATA-01, UI-01)', () => {
  it('should_lock_every_level_but_the_first_when_nothing_was_played', async () => {
    // Arrange
    const c = app();

    // Act
    const progress = await c.getProgress.execute({ gameId: 'hexa-fit', levelIds: FIT_IDS });

    // Assert
    expect(progress.completedLevels).toBe(0);
    expect(progress.levels.filter(level => level.unlocked).map(level => level.levelId)).toEqual(['fit-01']);
  });

  it('should_save_three_stars_and_unlock_the_next_level_when_a_fit_level_is_won_at_par', async () => {
    // Arrange
    const c = app();

    // Act
    const saved = await winFitLevel(c, 'fit-01');
    const progress = await c.getProgress.execute({ gameId: 'hexa-fit', levelIds: FIT_IDS });

    // Assert
    expect(saved).toMatchObject({ gameId: 'hexa-fit', levelId: 'fit-01', stars: 3 });
    expect(progress.levels.at(0)).toMatchObject({ levelId: 'fit-01', completed: true, stars: 3 });
    expect(progress.levels.at(1)).toMatchObject({ levelId: 'fit-02', unlocked: true, completed: false });
    expect(progress.levels.at(2)?.unlocked).toBe(false);
  });

  it('should_record_nothing_when_a_level_is_left_before_winning', async () => {
    // Arrange
    const c = app();
    const level = await c.levels.get('hexa-fit', 'fit-01');
    if (level === undefined) throw new Error('fit-01 should be bundled');
    const game = await c.startGame.execute({ gameId: 'hexa-fit', level });

    // Act
    const saved = await c.recordResult.execute({ sessionId: game.sessionId });
    const progress = await c.getProgress.execute({ gameId: 'hexa-fit', levelIds: FIT_IDS });

    // Assert
    expect(saved).toBeUndefined();
    expect(progress.completedLevels).toBe(0);
  });

  it('should_keep_the_best_score_when_an_endless_game_ends_lower_than_the_record', async () => {
    // Arrange
    const c = app();
    await c.saveProgress.execute({ gameId: 'hexa-lines', score: 500 });
    const game = await c.startGame.execute({ gameId: 'hexa-lines', seed: 7 });
    await c.applyMove.execute({ sessionId: game.sessionId, move: { pieceIndex: 0, anchor: { q: 0, r: 0 } } });

    // Act
    await c.recordResult.execute({ sessionId: game.sessionId });
    const progress = await c.getProgress.execute({ gameId: 'hexa-lines', levelIds: [] });

    // Assert
    expect(progress.highScore).toBe(500);
    expect(progress.levels).toEqual([]);
  });

  it('should_raise_the_record_when_an_endless_game_beats_it', async () => {
    // Arrange
    const c = app();
    const game = await c.startGame.execute({ gameId: 'hexa-lines', seed: 7 });
    const out = await c.applyMove.execute({ sessionId: game.sessionId, move: { pieceIndex: 0, anchor: { q: 0, r: 0 } } });

    // Act
    await c.recordResult.execute({ sessionId: game.sessionId });
    const progress = await c.getProgress.execute({ gameId: 'hexa-lines', levelIds: [] });

    // Assert
    expect(out.snapshot.score).toBeGreaterThan(0);
    expect(progress.highScore).toBe(out.snapshot.score);
  });
});
