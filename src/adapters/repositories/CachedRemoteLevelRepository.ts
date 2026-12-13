import type {
  IApiClient,
  IKeyValueStorage,
  ILevelRepository,
} from '../../application/ports';
import type { LevelDefinition } from '../../domain/IVariantFactory';

const CACHE_KEY_PREFIX = 'hexablock.levels.cache.v1:';

const isLevelDefinition = (
  value: unknown,
): value is LevelDefinition<unknown> =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { gameId?: unknown }).gameId === 'string' &&
  typeof (value as { levelId?: unknown }).levelId === 'string' &&
  typeof (value as { order?: unknown }).order === 'number' &&
  typeof (value as { version?: unknown }).version === 'number' &&
  'spec' in value;

const sortLevels = (
  levels: readonly LevelDefinition<unknown>[],
): readonly LevelDefinition<unknown>[] =>
  [...levels].sort((a, b) => a.order - b.order);

/**
 * Offline-first level repository (Layer 3 adapter):
 * reads cached remote levels (or bundled fallback) immediately with zero network
 * latency, and supports explicit `refresh(gameId)` to pull updated remote levels
 * from `GET /levels?gameId=...` without recompiling the app.
 */
export class CachedRemoteLevelRepository
  implements ILevelRepository<LevelDefinition<unknown>>
{
  constructor(
    private readonly fallback: ILevelRepository<LevelDefinition<unknown>>,
    private readonly api: Pick<IApiClient, 'listLevels'>,
    private readonly cache?: IKeyValueStorage,
  ) {}

  async list(gameId: string): Promise<readonly LevelDefinition<unknown>[]> {
    const cached = await this.readCache(gameId);
    if (cached !== undefined && cached.length > 0) {
      return cached;
    }
    return this.fallback.list(gameId);
  }

  async get(
    gameId: string,
    levelId: string,
  ): Promise<LevelDefinition<unknown> | undefined> {
    const levels = await this.list(gameId);
    return levels.find((level) => level.levelId === levelId);
  }

  /** Pulls remote levels for one gameId, updates cache when non-empty, falls back offline. */
  async refresh(gameId: string): Promise<readonly LevelDefinition<unknown>[]> {
    if (this.api.listLevels === undefined) {
      return this.list(gameId);
    }

    try {
      const response = await this.api.listLevels(gameId);
      const valid = sortLevels(
        (response.levels ?? []).filter(
          (level): level is LevelDefinition<unknown> =>
            isLevelDefinition(level) && level.gameId === gameId,
        ),
      );
      if (valid.length > 0) {
        await this.writeCache(gameId, valid);
        return valid;
      }
    } catch {
      // Offline or server error: keep cached or bundled levels without interrupting play.
    }

    return this.list(gameId);
  }

  private async readCache(
    gameId: string,
  ): Promise<readonly LevelDefinition<unknown>[] | undefined> {
    if (this.cache === undefined) return undefined;
    try {
      const raw = await this.cache.getItem(`${CACHE_KEY_PREFIX}${gameId}`);
      if (raw === null) return undefined;
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return undefined;
      const valid = parsed.filter(
        (item): item is LevelDefinition<unknown> =>
          isLevelDefinition(item) && item.gameId === gameId,
      );
      return valid.length > 0 ? sortLevels(valid) : undefined;
    } catch {
      return undefined;
    }
  }

  private async writeCache(
    gameId: string,
    levels: readonly LevelDefinition<unknown>[],
  ): Promise<void> {
    if (this.cache === undefined) return;
    try {
      await this.cache.setItem(
        `${CACHE_KEY_PREFIX}${gameId}`,
        JSON.stringify(levels),
      );
    } catch {
      // Cache persistence is best effort.
    }
  }
}
