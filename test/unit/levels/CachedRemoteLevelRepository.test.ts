import { CachedRemoteLevelRepository } from '../../../src/adapters/repositories/CachedRemoteLevelRepository';
import type { ILevelRepository, RemoteLevelListResponse } from '../../../src/application/ports';
import type { LevelDefinition } from '../../../src/domain/IVariantFactory';
import { InMemoryKeyValueStorage } from '../../../src/infrastructure/storage/InMemoryKeyValueStorage';

const bundledLevels: readonly LevelDefinition<unknown>[] = [
  { gameId: 'hexa-fit', levelId: 'fit-01', order: 1, version: 1, spec: { cells: [{ q: 0, r: 0 }] } },
  { gameId: 'hexa-fit', levelId: 'fit-02', order: 2, version: 1, spec: { cells: [{ q: 0, r: 0 }] } },
];

const createFallback = (): ILevelRepository<LevelDefinition<unknown>> => ({
  list: async gameId => (gameId === 'hexa-fit' ? bundledLevels : []),
  get: async (gameId, levelId) =>
    gameId === 'hexa-fit' ? bundledLevels.find(level => level.levelId === levelId) : undefined,
});

describe('CachedRemoteLevelRepository (DATA-01, SYNC-01)', () => {
  it('should_return_bundled_levels_when_cache_is_empty', async () => {
    // Arrange
    const storage = new InMemoryKeyValueStorage();
    const listLevels = jest.fn<Promise<RemoteLevelListResponse>, [string]>();
    const repo = new CachedRemoteLevelRepository(createFallback(), { listLevels }, storage);

    // Act
    const levels = await repo.list('hexa-fit');

    // Assert
    expect(levels).toHaveLength(2);
    expect(levels[0]?.version).toBe(1);
    expect(listLevels).not.toHaveBeenCalled();
  });

  it('should_fetch_cache_and_serve_updated_remote_levels_when_refresh_succeeds', async () => {
    // Arrange
    const storage = new InMemoryKeyValueStorage();
    const remoteLevels: readonly LevelDefinition<unknown>[] = [
      { gameId: 'hexa-fit', levelId: 'fit-02', order: 2, version: 2, spec: { updated: true } },
      { gameId: 'hexa-fit', levelId: 'fit-01', order: 1, version: 2, spec: { updated: true } },
    ];
    const repoA = new CachedRemoteLevelRepository(
      createFallback(),
      { listLevels: async gameId => ({ gameId, levels: remoteLevels }) },
      storage,
    );

    // Act
    const refreshed = await repoA.refresh('hexa-fit');
    const repoAfterRestart = new CachedRemoteLevelRepository(
      createFallback(),
      { listLevels: async () => { throw new Error('offline'); } },
      storage,
    );
    const cached = await repoAfterRestart.list('hexa-fit');

    // Assert
    expect(refreshed.map(l => `${l.levelId}:v${l.version}`)).toEqual(['fit-01:v2', 'fit-02:v2']);
    expect(cached.map(l => `${l.levelId}:v${l.version}`)).toEqual(['fit-01:v2', 'fit-02:v2']);
  });

  it('should_keep_bundled_levels_when_remote_api_fails_or_returns_empty', async () => {
    // Arrange
    const storage = new InMemoryKeyValueStorage();
    const failingRepo = new CachedRemoteLevelRepository(
      createFallback(),
      { listLevels: async () => { throw new Error('network down'); } },
      storage,
    );
    const emptyRepo = new CachedRemoteLevelRepository(
      createFallback(),
      { listLevels: async gameId => ({ gameId, levels: [] }) },
      storage,
    );

    // Act
    const afterFailure = await failingRepo.refresh('hexa-fit');
    const afterEmpty = await emptyRepo.refresh('hexa-fit');

    // Assert
    expect(afterFailure.map(l => l.levelId)).toEqual(['fit-01', 'fit-02']);
    expect(afterEmpty.map(l => l.levelId)).toEqual(['fit-01', 'fit-02']);
  });
});
