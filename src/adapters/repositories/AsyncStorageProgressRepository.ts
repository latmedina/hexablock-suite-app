import type {
  IKeyValueStorage,
  IProgressRepository,
} from '../../application/ports';
import type { ProgressSnapshot } from '../../domain/scoring/IProgressModel';

const STORAGE_PREFIX = 'hexablock.progress.v1:';
const GAME_WIDE_SLOT = '__game__';

interface StoredGameBucket {
  readonly entries: Record<string, ProgressSnapshot>;
}

function isValidSnapshot(value: unknown): value is ProgressSnapshot {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  if (typeof obj.gameId !== 'string' || obj.gameId.length === 0) return false;
  if (typeof obj.score !== 'number' || !Number.isFinite(obj.score)) {
    return false;
  }
  if (obj.levelId !== undefined && typeof obj.levelId !== 'string') {
    return false;
  }
  if (obj.stars !== undefined && typeof obj.stars !== 'number') {
    return false;
  }
  return true;
}

function copySnapshot(snapshot: ProgressSnapshot): ProgressSnapshot {
  return {
    gameId: snapshot.gameId,
    ...(snapshot.levelId !== undefined ? { levelId: snapshot.levelId } : {}),
    score: snapshot.score,
    ...(snapshot.stars !== undefined ? { stars: snapshot.stars } : {}),
  };
}

/**
 * Adapter implementing IProgressRepository over an injected IKeyValueStorage
 * (backed by React Native AsyncStorage in Layer 4).
 * Progress is strictly partitioned per gameId key and per levelId slot.
 */
export class AsyncStorageProgressRepository implements IProgressRepository {
  constructor(
    private readonly storage: IKeyValueStorage,
    private readonly keyPrefix = STORAGE_PREFIX,
  ) {}

  async get(
    gameId: string,
    levelId?: string,
  ): Promise<ProgressSnapshot | undefined> {
    const bucket = await this.readBucket(gameId);
    const slot = levelId ?? GAME_WIDE_SLOT;
    const found = bucket[slot];
    return found !== undefined ? copySnapshot(found) : undefined;
  }

  async save(snapshot: ProgressSnapshot): Promise<void> {
    const bucket = await this.readBucket(snapshot.gameId);
    const slot = snapshot.levelId ?? GAME_WIDE_SLOT;
    bucket[slot] = copySnapshot(snapshot);
    const payload: StoredGameBucket = { entries: bucket };
    await this.storage.setItem(
      this.storageKey(snapshot.gameId),
      JSON.stringify(payload),
    );
  }

  async all(gameId: string): Promise<readonly ProgressSnapshot[]> {
    const bucket = await this.readBucket(gameId);
    return Object.entries(bucket)
      .sort(([slotA], [slotB]) => {
        if (slotA === GAME_WIDE_SLOT) return -1;
        if (slotB === GAME_WIDE_SLOT) return 1;
        return slotA.localeCompare(slotB);
      })
      .map(([, snapshot]) => copySnapshot(snapshot));
  }

  private storageKey(gameId: string): string {
    return `${this.keyPrefix}${gameId}`;
  }

  private async readBucket(
    gameId: string,
  ): Promise<Record<string, ProgressSnapshot>> {
    const raw = await this.storage.getItem(this.storageKey(gameId));
    if (raw === null) return {};
    try {
      const parsed: unknown = JSON.parse(raw);
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        !('entries' in parsed) ||
        typeof (parsed as { entries: unknown }).entries !== 'object' ||
        (parsed as { entries: unknown }).entries === null
      ) {
        return {};
      }
      const entries = (parsed as StoredGameBucket).entries;
      const clean: Record<string, ProgressSnapshot> = {};
      for (const [slot, candidate] of Object.entries(entries)) {
        if (isValidSnapshot(candidate)) {
          clean[slot] = copySnapshot(candidate);
        }
      }
      return clean;
    } catch {
      return {};
    }
  }
}
