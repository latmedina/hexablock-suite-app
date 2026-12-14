import {
  AUTH_EMAIL_KEY,
  AUTH_USERNAME_KEY,
  LoginUseCase,
  RefreshRemoteLevelsUseCase,
  RegisterUseCase,
  type LoginInput,
  type RefreshedLevelsMap,
  type RegisterInput,
} from '../../../src/application/use-cases/auth/AuthUseCases';
import type {
  IApiClient,
  ILevelRepository,
  ILogger,
  RemoteAuthResponse,
  RemoteUser,
} from '../../../src/application/ports';
import type { IUseCase } from '../../../src/application/use-cases/IUseCase';
import type { LevelDefinition } from '../../../src/domain/IVariantFactory';
import { SessionManager } from '../../../src/adapters/session/SessionManager';
import { InMemoryTokenStore } from '../../../src/infrastructure/http/SecureTokenStore';
import { InMemoryMetrics } from '../../../src/infrastructure/metrics/InMemoryMetrics';
import { InMemoryKeyValueStorage } from '../../../src/infrastructure/storage/InMemoryKeyValueStorage';
import { resilient, traced, type AspectDeps } from '../../../src/main/aspects';

class SpyLogger implements ILogger {
  readonly infos: Array<{ readonly message: string; readonly data: unknown }> = [];
  readonly errors: Array<{ readonly message: string; readonly error: unknown }> = [];

  info(message: string, data?: unknown): void {
    this.infos.push({ message, data });
  }

  error(message: string, error?: unknown): void {
    this.errors.push({ message, error });
  }
}

/**
 * Layer 2 — Testing API (Fluent Builder) for LoginUseCase, RegisterUseCase,
 * and RefreshRemoteLevelsUseCase wrapped with Composition Root AOP aspects.
 */
export class AuthUseCasesTestAPI {
  private readonly storage = new InMemoryKeyValueStorage();
  private readonly tokenStore = new InMemoryTokenStore();
  private readonly session = new SessionManager(this.tokenStore);
  private readonly logger = new SpyLogger();
  private readonly metrics = new InMemoryMetrics();
  private clockMs = 1000;
  private authResponse?: RemoteAuthResponse;
  private syncedGames: string[] = [];
  private refreshedGames: string[] = [];
  private refreshFailuresRemaining = 0;
  private remoteLevels: Record<string, readonly LevelDefinition<unknown>[]> = {};
  private lastUser?: RemoteUser;
  private lastRefreshedLevels?: RefreshedLevelsMap;

  private readonly catalog = {
    ids: () => ['hexa-lines', 'hexa-sort'] as const,
  };

  private aspectDeps(): AspectDeps {
    return {
      logger: this.logger,
      clock: {
        now: () => {
          this.clockMs += 5;
          return this.clockMs;
        },
      },
      metrics: this.metrics,
      delay: { wait: async () => undefined },
    };
  }

  private createLevelRepo(): ILevelRepository<LevelDefinition<unknown>> {
    return {
      list: async gameId => this.remoteLevels[gameId] ?? [],
      get: async (gameId, levelId) =>
        (this.remoteLevels[gameId] ?? []).find(l => l.levelId === levelId),
      refresh: async gameId => {
        this.refreshedGames.push(gameId);
        if (this.refreshFailuresRemaining > 0) {
          this.refreshFailuresRemaining -= 1;
          throw new Error('transient network error');
        }
        return this.remoteLevels[gameId] ?? [];
      },
    };
  }

  private createSyncUseCase(): IUseCase<{ readonly gameId: string }, unknown> {
    return {
      execute: async input => {
        this.syncedGames.push(input.gameId);
      },
    };
  }

  givenApiAuthResponse(response: RemoteAuthResponse): this {
    this.authResponse = response;
    return this;
  }

  givenRemoteLevels(
    gameId: string,
    levels: readonly LevelDefinition<unknown>[],
  ): this {
    this.remoteLevels[gameId] = levels;
    return this;
  }

  givenTransientRefreshFailures(count: number): this {
    this.refreshFailuresRemaining = count;
    return this;
  }

  async whenExecutingTracedLogin(command: LoginInput): Promise<this> {
    const api: Pick<IApiClient, 'login'> = {
      login: async () => this.authResponse!,
    };
    const refreshUseCase = new RefreshRemoteLevelsUseCase(
      this.catalog,
      this.createLevelRepo(),
    );
    const sut = traced(
      new LoginUseCase(
        api,
        this.session,
        this.storage,
        this.catalog,
        this.createSyncUseCase(),
        refreshUseCase,
      ),
      'Login',
      this.aspectDeps(),
    );
    this.lastUser = await sut.execute(command);
    return this;
  }

  async whenExecutingTracedRegister(command: RegisterInput): Promise<this> {
    const api: Pick<IApiClient, 'register'> = {
      register: async () => this.authResponse!,
    };
    const refreshUseCase = new RefreshRemoteLevelsUseCase(
      this.catalog,
      this.createLevelRepo(),
    );
    const sut = traced(
      new RegisterUseCase(
        api,
        this.session,
        this.storage,
        this.catalog,
        this.createSyncUseCase(),
        refreshUseCase,
      ),
      'Register',
      this.aspectDeps(),
    );
    this.lastUser = await sut.execute(command);
    return this;
  }

  async whenExecutingResilientRefreshLevels(): Promise<this> {
    const sut = resilient(
      new RefreshRemoteLevelsUseCase(this.catalog, this.createLevelRepo()),
      'RefreshRemoteLevels',
      this.aspectDeps(),
      { attempts: 2, baseDelayMs: 1 },
    );
    this.lastRefreshedLevels = await sut.execute({});
    return this;
  }

  async thenSessionAndProfileShouldBePersisted(expected: {
    readonly token: string;
    readonly email: string;
    readonly username: string;
  }): Promise<this> {
    expect(this.session.isAuthenticated()).toBe(true);
    expect(this.session.token()).toBe(expected.token);
    expect(await this.storage.getItem(AUTH_EMAIL_KEY)).toBe(expected.email);
    expect(await this.storage.getItem(AUTH_USERNAME_KEY)).toBe(expected.username);
    expect(this.lastUser?.username).toBe(expected.username);
    return this;
  }

  thenPostAuthSyncAndRefreshShouldHaveRun(): this {
    expect(this.syncedGames).toEqual(['hexa-lines', 'hexa-sort']);
    expect(this.refreshedGames).toEqual(['hexa-lines', 'hexa-sort']);
    return this;
  }

  thenCredentialsShouldBeRedactedInLogs(useCaseName: string): this {
    expect(this.logger.infos.map(entry => entry.message)).toEqual([
      `→ ${useCaseName}`,
      `← ${useCaseName}`,
    ]);
    const serialized = JSON.stringify(this.logger.infos);
    expect(serialized).not.toContain('SuperSecretPassword123');
    expect(serialized).not.toContain('player@hexablock.dev');
    expect(serialized).not.toContain('newplayer@hexablock.dev');
    expect(serialized).not.toContain('jwt-secret-token-xyz');
    expect(Object.keys(this.metrics.summary())).toEqual([useCaseName]);
    return this;
  }

  thenRemoteLevelsShouldBeReturnedAfterRetry(
    gameId: string,
    expectedVersion: number,
  ): this {
    expect(this.lastRefreshedLevels?.[gameId]?.[0]?.version).toBe(expectedVersion);
    expect(Object.keys(this.metrics.summary())).toEqual([
      'RefreshRemoteLevels',
    ]);
    return this;
  }
}
