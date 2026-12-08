import type { FitLevelSpec } from '../../../src/domain/variants/hexa-fit/HexaFitTypes';
import { BundledLevelRepository } from '../../../src/infrastructure/levels/BundledLevelRepository';
import { createContainer } from '../../../src/main/container';

const quiet = { info: () => undefined, error: () => undefined };

describe('BundledLevelRepository (LEVEL-01)', () => {
  it('should_list_the_fifteen_fit_levels_in_order_when_hexa_fit_is_asked', async () => {
    // Arrange / Act
    const levels = await new BundledLevelRepository().list('hexa-fit');

    // Assert
    expect(levels).toHaveLength(15);
    expect(levels.map(level => level.order)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
    expect(levels.every(level => level.gameId === 'hexa-fit')).toBe(true);
  });

  it('should_list_the_ten_sort_levels_in_order_when_hexa_sort_is_asked', async () => {
    // Arrange / Act
    const levels = await new BundledLevelRepository().list('hexa-sort');

    // Assert
    expect(levels.map(level => level.levelId)).toEqual(Array.from({ length: 10 }, (_, i) => `sort-${String(i + 1).padStart(2, '0')}`));
  });

  it('should_start_every_bundled_sort_level_through_the_use_cases_when_it_is_picked', async () => {
    // Arrange
    const c = createContainer({ clock: { now: () => 0 }, logger: quiet });
    const levels = await c.levels.list('hexa-sort');

    // Act
    const games = await Promise.all(levels.map(level => c.startGame.execute({ gameId: 'hexa-sort', level })));

    // Assert
    expect(games.map(game => `${game.levelId}:${game.outcome}`)).toEqual(levels.map(level => `${level.levelId}:playing`));
  });

  it('should_return_no_levels_when_the_game_is_endless', async () => {
    // Arrange / Act
    const levels = await new BundledLevelRepository().list('hexa-lines');

    // Assert
    expect(levels).toEqual([]);
  });

  it('should_win_every_bundled_fit_level_when_its_solution_is_played_through_the_use_cases', async () => {
    // Arrange
    const c = createContainer({ clock: { now: () => 0 }, logger: quiet });
    const levels = await c.levels.list('hexa-fit');
    const outcomes: string[] = [];

    // Act
    for (const level of levels) {
      const game = await c.startGame.execute({ gameId: 'hexa-fit', level });
      let last = game.outcome;
      for (const step of (level.spec as FitLevelSpec).solution) {
        const out = await c.applyMove.execute({ sessionId: game.sessionId, move: { type: 'place', ...step } });
        last = out.snapshot.outcome;
      }
      outcomes.push(`${level.levelId}:${last}`);
    }

    // Assert
    expect(outcomes).toEqual(levels.map(level => `${level.levelId}:victory`));
  });
});
