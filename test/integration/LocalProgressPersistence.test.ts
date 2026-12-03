import { AsyncStorageProgressRepository } from '../../src/adapters/repositories/AsyncStorageProgressRepository';
import { ApplicationError } from '../../src/application/ApplicationError';
import {
  GetProgressUseCase,
  SaveProgressUseCase,
} from '../../src/application/use-cases/progress/SaveProgressUseCase';
import { InMemoryKeyValueStorage } from '../../src/infrastructure/storage/InMemoryKeyValueStorage';

describe('Local progress persistence (DATA-01 / #51)', () => {
  it('should_survive_app_restart_when_recreating_repository_over_same_storage', async () => {
    // Arrange
    const storage = new InMemoryKeyValueStorage();
    const firstLaunchRepo = new AsyncStorageProgressRepository(storage);
    const saveFirstLaunch = new SaveProgressUseCase(firstLaunchRepo);

    await saveFirstLaunch.execute({ gameId: 'hexa-lines', score: 3440 });
    await saveFirstLaunch.execute({
      gameId: 'hexa-fit',
      levelId: 'fit-01',
      score: 860,
      stars: 2,
    });

    // Act: simulate app restart with fresh repository + use case instances over persisted storage
    const restartedRepo = new AsyncStorageProgressRepository(storage);
    const getAfterRestart = new GetProgressUseCase(restartedRepo);
    const lines = await getAfterRestart.execute({ gameId: 'hexa-lines' });
    const fit = await getAfterRestart.execute({ gameId: 'hexa-fit' });

    // Assert
    expect(lines).toEqual([{ gameId: 'hexa-lines', score: 3440 }]);
    expect(fit).toEqual([
      { gameId: 'hexa-fit', levelId: 'fit-01', score: 860, stars: 2 },
    ]);
  });

  it('should_keep_highest_score_for_endless_games_when_saving_lines_and_merge_progress', async () => {
    // Arrange
    const storage = new InMemoryKeyValueStorage();
    const repo = new AsyncStorageProgressRepository(storage);
    const save = new SaveProgressUseCase(repo);

    // Act
    await save.execute({ gameId: 'hexa-lines', score: 4500 });
    const afterLower = await save.execute({ gameId: 'hexa-lines', score: 1200 });
    await save.execute({ gameId: 'hexa-merge', score: 2048 });
    const afterHigher = await save.execute({ gameId: 'hexa-merge', score: 8192 });

    // Assert
    expect(afterLower).toEqual({ gameId: 'hexa-lines', score: 4500 });
    expect(afterHigher).toEqual({ gameId: 'hexa-merge', score: 8192 });
    expect(await repo.get('hexa-lines')).toEqual({
      gameId: 'hexa-lines',
      score: 4500,
    });
    expect(await repo.get('hexa-merge')).toEqual({
      gameId: 'hexa-merge',
      score: 8192,
    });
  });

  it('should_keep_best_score_and_best_stars_separately_per_level_when_saving_fit_and_sort_progress', async () => {
    // Arrange
    const storage = new InMemoryKeyValueStorage();
    const repo = new AsyncStorageProgressRepository(storage);
    const save = new SaveProgressUseCase(repo);

    // Act
    await save.execute({
      gameId: 'hexa-fit',
      levelId: 'fit-01',
      score: 900,
      stars: 2,
    });
    const mergedFit = await save.execute({
      gameId: 'hexa-fit',
      levelId: 'fit-01',
      score: 750,
      stars: 3,
    });
    await save.execute({
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      score: 320,
    });
    await save.execute({
      gameId: 'hexa-sort',
      levelId: 'sort-02',
      score: 540,
    });

    // Assert
    expect(mergedFit).toEqual({
      gameId: 'hexa-fit',
      levelId: 'fit-01',
      score: 900,
      stars: 3,
    });
    expect(await repo.all('hexa-sort')).toEqual([
      { gameId: 'hexa-sort', levelId: 'sort-01', score: 320 },
      { gameId: 'hexa-sort', levelId: 'sort-02', score: 540 },
    ]);
  });

  it('should_isolate_progress_by_game_id_when_multiple_games_save_same_level_id', async () => {
    // Arrange
    const storage = new InMemoryKeyValueStorage();
    const repo = new AsyncStorageProgressRepository(storage);
    const save = new SaveProgressUseCase(repo);

    // Act
    await save.execute({
      gameId: 'hexa-fit',
      levelId: 'level-01',
      score: 950,
      stars: 3,
    });
    await save.execute({
      gameId: 'hexa-sort',
      levelId: 'level-01',
      score: 210,
    });

    // Assert
    expect(await repo.get('hexa-fit', 'level-01')).toEqual({
      gameId: 'hexa-fit',
      levelId: 'level-01',
      score: 950,
      stars: 3,
    });
    expect(await repo.get('hexa-sort', 'level-01')).toEqual({
      gameId: 'hexa-sort',
      levelId: 'level-01',
      score: 210,
    });
  });

  it('should_recover_gracefully_when_stored_json_is_corrupted', async () => {
    // Arrange
    const storage = new InMemoryKeyValueStorage();
    await storage.setItem('hexablock.progress.v1:hexa-lines', '{not-json');
    const repo = new AsyncStorageProgressRepository(storage);

    // Act
    const allBefore = await repo.all('hexa-lines');
    await repo.save({ gameId: 'hexa-lines', score: 777 });
    const saved = await repo.get('hexa-lines');

    // Assert
    expect(allBefore).toEqual([]);
    expect(saved).toEqual({ gameId: 'hexa-lines', score: 777 });
  });

  it('should_reject_invalid_progress_snapshot_when_game_id_is_empty_or_score_is_negative', async () => {
    // Arrange
    const storage = new InMemoryKeyValueStorage();
    const save = new SaveProgressUseCase(
      new AsyncStorageProgressRepository(storage),
    );

    // Act & Assert
    await expect(save.execute({ gameId: '   ', score: 100 })).rejects.toThrow(
      ApplicationError,
    );
    await expect(
      save.execute({ gameId: 'hexa-lines', score: -5 }),
    ).rejects.toThrow(ApplicationError);
    await expect(
      save.execute({
        gameId: 'hexa-fit',
        levelId: 'fit-01',
        score: 100,
        stars: 4,
      }),
    ).rejects.toThrow(ApplicationError);
  });
});
