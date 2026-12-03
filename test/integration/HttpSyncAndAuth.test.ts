import { HttpApiClient } from '../../src/adapters/http/HttpApiClient';
import { SessionManager } from '../../src/adapters/session/SessionManager';
import { ApplicationError } from '../../src/application/ApplicationError';
import { AuthorizationUseCaseDecorator } from '../../src/application/aspects';
import type {
  HttpRequest,
  HttpResponse,
  IHttpTransport,
  IProgressRepository,
  RemoteLeaderboardEntry,
  RemoteProgress,
  RemoteProgressPayload,
} from '../../src/application/ports';
import {
  GetLeaderboardUseCase,
  SubmitLeaderboardScoreUseCase,
  SyncProgressUseCase,
} from '../../src/application/use-cases/sync/SyncProgressUseCase';
import type { ProgressSnapshot } from '../../src/domain/scoring/IProgressModel';
import {
  InMemoryTokenStore,
  SecureTokenStore,
} from '../../src/infrastructure/http/SecureTokenStore';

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

describe('HTTP API client, JWT session, authorization aspect and sync (SYNC-01 / #52)', () => {
  it('should_preserve_offline_and_server_maximum_marks_when_syncing_progress_after_offline_play', async () => {
    // Arrange
    const transport = new FakeBackendTransport();
    transport.progressByGame.set('hexa-fit', {
      userId: 'u-1',
      gameId: 'hexa-fit',
      highScore: 1400,
      levels: [
        { levelId: 'fit-01', completed: true, stars: 3, bestScore: 900 },
        { levelId: 'fit-02', completed: true, stars: 1, bestScore: 700 },
      ],
      updatedAt: '2026-12-02T20:00:00.000Z',
    });

    const session = new SessionManager(new InMemoryTokenStore());
    const api = new HttpApiClient('https://api.hexablock.test', transport, session);
    const local = new InMemoryProgressRepo();

    // Player plays offline before logging in
    await local.save({ gameId: 'hexa-fit', score: 1100 });
    await local.save({
      gameId: 'hexa-fit',
      levelId: 'fit-01',
      score: 980,
      stars: 2,
    });
    await local.save({
      gameId: 'hexa-fit',
      levelId: 'fit-03',
      score: 850,
      stars: 2,
    });

    const auth = await api.login('player@example.com', 'StrongPassword123');
    await session.setToken(auth.accessToken);
    const sync = new AuthorizationUseCaseDecorator(
      new SyncProgressUseCase(local, api),
      session,
    );

    // Act
    const synced = await sync.execute({ gameId: 'hexa-fit' });

    // Assert
    expect(synced.highScore).toBe(1400);
    expect(await local.get('hexa-fit')).toEqual({
      gameId: 'hexa-fit',
      score: 1400,
    });
    expect(await local.get('hexa-fit', 'fit-01')).toEqual({
      gameId: 'hexa-fit',
      levelId: 'fit-01',
      score: 980,
      stars: 3,
    });
    expect(await local.get('hexa-fit', 'fit-02')).toEqual({
      gameId: 'hexa-fit',
      levelId: 'fit-02',
      score: 700,
      stars: 1,
    });
    expect(await local.get('hexa-fit', 'fit-03')).toEqual({
      gameId: 'hexa-fit',
      levelId: 'fit-03',
      score: 850,
      stars: 2,
    });
  });

  it('should_reject_protected_use_case_with_auth_required_when_session_is_not_authenticated', async () => {
    // Arrange
    const transport = new FakeBackendTransport();
    const session = new SessionManager(new InMemoryTokenStore());
    const api = new HttpApiClient('https://api.hexablock.test', transport, session);
    const protectedSubmit = new AuthorizationUseCaseDecorator(
      new SubmitLeaderboardScoreUseCase(api),
      session,
    );

    // Act & Assert
    await expect(
      protectedSubmit.execute({ gameId: 'hexa-lines', score: 500 }),
    ).rejects.toThrow(new ApplicationError('auth.required'));
    expect(transport.requests).toHaveLength(0);
  });

  it('should_not_mix_games_or_levels_when_submitting_and_querying_leaderboard', async () => {
    // Arrange
    const transport = new FakeBackendTransport();
    const session = new SessionManager(new InMemoryTokenStore());
    await session.setToken('jwt-valid-token');
    const api = new HttpApiClient('https://api.hexablock.test', transport, session);
    const submit = new AuthorizationUseCaseDecorator(
      new SubmitLeaderboardScoreUseCase(api),
      session,
    );
    const getLeaderboard = new GetLeaderboardUseCase(api);

    // Act
    await submit.execute({ gameId: 'hexa-lines', score: 3440 });
    await submit.execute({
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      score: 420,
    });
    await submit.execute({
      gameId: 'hexa-sort',
      levelId: 'sort-02',
      score: 910,
    });

    const lines = await getLeaderboard.execute({ gameId: 'hexa-lines' });
    const sort1 = await getLeaderboard.execute({
      gameId: 'hexa-sort',
      levelId: 'sort-01',
    });
    const sortGlobal = await getLeaderboard.execute({ gameId: 'hexa-sort' });

    // Assert
    expect(lines.entries.map((e) => e.score)).toEqual([3440]);
    expect(sort1.entries.map((e) => e.score)).toEqual([420]);
    expect(sortGlobal.entries).toHaveLength(0);
  });

  it('should_persist_and_restore_jwt_token_when_using_secure_token_store', async () => {
    // Arrange
    const secureMap = new Map<string, string>();
    const store = new SecureTokenStore({
      getItemAsync: (k) => Promise.resolve(secureMap.get(k) ?? null),
      setItemAsync: (k, v) => {
        secureMap.set(k, v);
        return Promise.resolve();
      },
      deleteItemAsync: (k) => {
        secureMap.delete(k);
        return Promise.resolve();
      },
    });
    const sessionA = new SessionManager(store);

    // Act
    await sessionA.setToken('jwt-persisted');
    const sessionB = new SessionManager(store);
    await sessionB.restore();

    // Assert
    expect(sessionB.isAuthenticated()).toBe(true);
    expect(sessionB.token()).toBe('jwt-persisted');
  });
});
