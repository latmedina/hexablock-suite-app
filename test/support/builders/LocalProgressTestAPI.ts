import { AsyncStorageProgressRepository } from '../../../src/adapters/repositories/AsyncStorageProgressRepository';
import { ApplicationError } from '../../../src/application/ApplicationError';
import {
  GetProgressUseCase,
  SaveProgressUseCase,
} from '../../../src/application/use-cases/progress/SaveProgressUseCase';
import type { ProgressSnapshot } from '../../../src/domain/scoring/IProgressModel';
import { InMemoryKeyValueStorage } from '../../../src/infrastructure/storage/InMemoryKeyValueStorage';

/**
 * Layer 2 — Testing API (Fluent Builder) for Local Progress Persistence (DATA-01).
 * Confines structural coupling (storage adapter, repository, SUTs, restart simulation, assertions).
 */
export class LocalProgressTestAPI {
  private readonly storage = new InMemoryKeyValueStorage();
  private repository = new AsyncStorageProgressRepository(this.storage);
  private saveSut = new SaveProgressUseCase(this.repository);
  private getSut = new GetProgressUseCase(this.repository);
  private lastSaved?: ProgressSnapshot;
  private lastLoaded?: readonly ProgressSnapshot[];
  private lastError?: unknown;

  async givenSavedProgress(
    snapshots: readonly ProgressSnapshot[],
  ): Promise<this> {
    for (const snapshot of snapshots) {
      this.lastSaved = await this.saveSut.execute(snapshot);
    }
    return this;
  }

  async givenCorruptedStorageBucket(gameId: string, raw = '{not-json'): Promise<this> {
    await this.storage.setItem(`hexablock.progress.v1:${gameId}`, raw);
    this.repository = new AsyncStorageProgressRepository(this.storage);
    this.saveSut = new SaveProgressUseCase(this.repository);
    this.getSut = new GetProgressUseCase(this.repository);
    return this;
  }

  whenRestartingApp(): this {
    this.repository = new AsyncStorageProgressRepository(this.storage);
    this.saveSut = new SaveProgressUseCase(this.repository);
    this.getSut = new GetProgressUseCase(this.repository);
    return this;
  }

  async whenSaving(snapshot: ProgressSnapshot): Promise<this> {
    this.lastSaved = undefined;
    this.lastError = undefined;
    try {
      this.lastSaved = await this.saveSut.execute(snapshot);
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  async whenLoadingAllForGame(gameId: string): Promise<this> {
    this.lastLoaded = undefined;
    this.lastError = undefined;
    try {
      this.lastLoaded = await this.getSut.execute({ gameId });
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  thenReturnedSnapshotShouldEqual(expected: ProgressSnapshot): this {
    expect(this.lastError).toBeUndefined();
    expect(this.lastSaved).toEqual(expected);
    return this;
  }

  thenLoadedProgressShouldEqual(expected: readonly ProgressSnapshot[]): this {
    expect(this.lastError).toBeUndefined();
    expect(this.lastLoaded).toEqual(expected);
    return this;
  }

  async thenStoredEntryShouldEqual(
    gameId: string,
    expected: ProgressSnapshot,
    levelId?: string,
  ): Promise<this> {
    expect(await this.repository.get(gameId, levelId)).toEqual(expected);
    return this;
  }

  async thenAllStoredEntriesShouldEqual(
    gameId: string,
    expected: readonly ProgressSnapshot[],
  ): Promise<this> {
    expect(await this.repository.all(gameId)).toEqual(expected);
    return this;
  }

  thenItShouldFailWithApplicationError(): this {
    expect(this.lastError).toBeInstanceOf(ApplicationError);
    return this;
  }
}
