import { HttpApiClient } from '../../../src/adapters/http/HttpApiClient';
import { SessionManager } from '../../../src/adapters/session/SessionManager';
import { ApplicationError } from '../../../src/application/ApplicationError';
import { AuthorizationUseCaseDecorator } from '../../../src/application/aspects';
import type {
  HttpRequest,
  HttpResponse,
  IHttpTransport,
  IProgressRepository,
  RemoteLeaderboardEntry,
  RemoteLeaderboardResponse,
  RemoteProgress,
  RemoteProgressPayload,
  SubmitScoreRequest,
} from '../../../src/application/ports';
import {
  GetLeaderboardUseCase,
  SubmitLeaderboardScoreUseCase,
  SyncProgressUseCase,
} from '../../../src/application/use-cases/sync/SyncProgressUseCase';
import type { ProgressSnapshot } from '../../../src/domain/scoring/IProgressModel';
import {
  InMemoryTokenStore,
  SecureTokenStore,
} from '../../../src/infrastructure/http/SecureTokenStore';

class InMemoryProgressRepo implements IProgressRepository {
  private readonly store = new Map<string, ProgressSnapshot>();

  private key(gameId: string, levelId?: string): string {
    return `${gameId}:${levelId ?? '__game__'}`;
  }

  get(gameId: string, levelId?: string): Promise<ProgressSnapshot | undefined> {
    return Promise.resolve(this.store.get(this.key(gameId, levelId)));
  }

  save(snapshot: ProgressSnapshot): Promise<void> {
    this.store.set(this.key(snapshot.gameId, snapshot.levelId), {
      ...snapshot,
    });
    return Promise.resolve();
  }

  all(gameId: string): Promise<readonly ProgressSnapshot[]> {
    return Promise.resolve(
      [...this.store.values()].filter((entry) => entry.gameId === gameId),
    );
  }
}

class FakeBackendTransport implements IHttpTransport {
  readonly requests: HttpRequest[] = [];
  readonly progressByGame = new Map<string, RemoteProgress>();
  readonly scores: RemoteLeaderboardEntry[] = [];

  send(request: HttpRequest): Promise<HttpResponse> {
    this.requests.push(request);
    const url = new URL(request.url);

    if (request.method === 'POST' && url.pathname === '/auth/login') {
      return Promise.resolve({
        status: 200,
        body: {
          accessToken: 'jwt-valid-token',
          user: {
            id: 'u-1',
            email: 'player@example.com',
            role: 'player',
            createdAt: '2026-12-03T00:00:00.000Z',
          },
        },
      });
    }

    if (request.method === 'PUT' && url.pathname.startsWith('/progress/')) {
      if (request.headers.Authorization !== 'Bearer jwt-valid-token') {
        return Promise.resolve({ status: 401, body: { status: 401 } });
      }
      const gameId = decodeURIComponent(
        url.pathname.slice('/progress/'.length),
      );
      const incoming = JSON.parse(request.body ?? '{}') as RemoteProgressPayload;
      const existing = this.progressByGame.get(gameId);

      const levelMap = new Map(
        (existing?.levels ?? []).map((l) => [l.levelId, l]),
      );
      for (const lvl of incoming.levels) {
        const prev = levelMap.get(lvl.levelId);
        levelMap.set(lvl.levelId, {
          levelId: lvl.levelId,
          completed: (prev?.completed ?? false) || lvl.completed,
          stars: Math.max(prev?.stars ?? 0, lvl.stars),
          bestScore: Math.max(prev?.bestScore ?? 0, lvl.bestScore),
        });
      }

      const merged: RemoteProgress = {
        userId: 'u-1',
        gameId,
        highScore: Math.max(existing?.highScore ?? 0, incoming.highScore),
        levels: [...levelMap.values()],
        updatedAt: '2026-12-03T01:00:00.000Z',
      };
      this.progressByGame.set(gameId, merged);
      return Promise.resolve({ status: 200, body: merged });
    }

    if (request.method === 'POST' && url.pathname === '/scores') {
      if (request.headers.Authorization !== 'Bearer jwt-valid-token') {
        return Promise.resolve({ status: 401, body: { status: 401 } });
      }
      const payload = JSON.parse(request.body ?? '{}') as {
        gameId: string;
        levelId?: string;
        score: number;
      };
      const entry: RemoteLeaderboardEntry = {
        userId: 'u-1',
        gameId: payload.gameId,
        levelId: payload.levelId ?? null,
        score: payload.score,
        achievedAt: '2026-12-03T01:00:00.000Z',
      };
      this.scores.push(entry);
      return Promise.resolve({ status: 201, body: entry });
    }

    if (request.method === 'GET' && url.pathname === '/leaderboard') {
      const gameId = url.searchParams.get('gameId') ?? '';
      const levelId = url.searchParams.get('levelId');
      const limit = Number(url.searchParams.get('limit') ?? '20');
      const filtered = this.scores
        .filter(
          (entry) =>
            entry.gameId === gameId &&
            (levelId ? entry.levelId === levelId : entry.levelId === null),
        )
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
      return Promise.resolve({
        status: 200,
        body: {
          gameId,
          levelId: levelId ?? null,
          limit,
          entries: filtered,
        },
      });
    }

    return Promise.resolve({ status: 404, body: { status: 404 } });
  }
}

/**
 * Layer 2 — Testing API (Fluent Builder) for HTTP Sync, JWT Session, and Leaderboard.
 * Confines structural coupling (transport double, token store, API client, decorated SUTs, assertions).
 */
export class HttpSyncAndAuthTestAPI {
  private readonly transport = new FakeBackendTransport();
  private readonly localProgress = new InMemoryProgressRepo();
  private readonly secureMap = new Map<string, string>();
  private readonly session = new SessionManager(new InMemoryTokenStore());
  private readonly api = new HttpApiClient(
    'https://api.hexablock.test',
    this.transport,
    this.session,
  );
  private readonly syncSut = new AuthorizationUseCaseDecorator(
    new SyncProgressUseCase(this.localProgress, this.api),
    this.session,
  );
  private readonly submitScoreSut = new AuthorizationUseCaseDecorator(
    new SubmitLeaderboardScoreUseCase(this.api),
    this.session,
  );
  private readonly getLeaderboardSut = new GetLeaderboardUseCase(this.api);
  private lastSynced?: RemoteProgress;
  private lastLeaderboard?: RemoteLeaderboardResponse;
  private restoredSession?: SessionManager;
  private lastError?: unknown;

  givenRemoteProgress(progress: RemoteProgress): this {
    this.transport.progressByGame.set(progress.gameId, progress);
    return this;
  }

  async givenOfflineProgress(
    snapshots: readonly ProgressSnapshot[],
  ): Promise<this> {
    for (const snapshot of snapshots) {
      await this.localProgress.save(snapshot);
    }
    return this;
  }

  async givenLoggedInPlayer(
    email = 'player@example.com',
    password = 'StrongPassword123',
  ): Promise<this> {
    const auth = await this.api.login(email, password);
    await this.session.setToken(auth.accessToken);
    return this;
  }

  async givenAuthenticatedToken(token = 'jwt-valid-token'): Promise<this> {
    await this.session.setToken(token);
    return this;
  }

  async givenSubmittedScores(
    scores: readonly SubmitScoreRequest[],
  ): Promise<this> {
    for (const request of scores) {
      await this.submitScoreSut.execute(request);
    }
    return this;
  }

  async whenSyncingProgress(gameId: string): Promise<this> {
    this.lastSynced = undefined;
    this.lastError = undefined;
    try {
      this.lastSynced = await this.syncSut.execute({ gameId });
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  async whenSubmittingScore(request: SubmitScoreRequest): Promise<this> {
    this.lastError = undefined;
    try {
      await this.submitScoreSut.execute(request);
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  async whenFetchingLeaderboard(
    gameId: string,
    levelId?: string,
  ): Promise<this> {
    this.lastLeaderboard = await this.getLeaderboardSut.execute({
      gameId,
      ...(levelId !== undefined ? { levelId } : {}),
    });
    return this;
  }

  async whenPersistingAndRestoringToken(token: string): Promise<this> {
    const store = new SecureTokenStore({
      getItemAsync: (k) => Promise.resolve(this.secureMap.get(k) ?? null),
      setItemAsync: (k, v) => {
        this.secureMap.set(k, v);
        return Promise.resolve();
      },
      deleteItemAsync: (k) => {
        this.secureMap.delete(k);
        return Promise.resolve();
      },
    });
    const sessionA = new SessionManager(store);
    await sessionA.setToken(token);
    const sessionB = new SessionManager(store);
    await sessionB.restore();
    this.restoredSession = sessionB;
    return this;
  }

  thenSyncedHighScoreShouldBe(expected: number): this {
    expect(this.lastError).toBeUndefined();
    expect(this.lastSynced?.highScore).toBe(expected);
    return this;
  }

  async thenLocalProgressShouldContain(
    expected: ProgressSnapshot,
  ): Promise<this> {
    expect(
      await this.localProgress.get(expected.gameId, expected.levelId),
    ).toEqual(expected);
    return this;
  }

  thenItShouldFailWithAuthRequired(): this {
    expect(this.lastError).toBeInstanceOf(ApplicationError);
    expect((this.lastError as ApplicationError).code).toBe('auth.required');
    return this;
  }

  thenNoNetworkRequestsShouldHaveBeenSent(): this {
    expect(this.transport.requests).toHaveLength(0);
    return this;
  }

  thenLeaderboardScoresShouldBe(expectedScores: readonly number[]): this {
    expect(this.lastLeaderboard?.entries.map((entry) => entry.score)).toEqual(
      expectedScores,
    );
    return this;
  }

  thenRestoredSessionShouldHoldToken(expectedToken: string): this {
    expect(this.restoredSession?.isAuthenticated()).toBe(true);
    expect(this.restoredSession?.token()).toBe(expectedToken);
    return this;
  }
}
