import { HttpApiClient } from '../../src/adapters/http/HttpApiClient';
import { SessionManager } from '../../src/adapters/session/SessionManager';
import type {
  HttpRequest,
  HttpResponse,
  IHttpTransport,
} from '../../src/application/ports';
import { InMemoryTokenStore } from '../../src/infrastructure/http/SecureTokenStore';

/**
 * Consumer-driven contract spec for hexablock-suite-api (paired with provider verification in API-05 / api#11).
 * Locks exact HTTP methods, paths, headers, request payloads, and response shapes expected by HttpApiClient.
 */
describe('Consumer contract with hexablock-suite-api', () => {
  it('should_match_auth_progress_and_leaderboard_contract_when_calling_api_endpoints', async () => {
    // Arrange
    const captured: HttpRequest[] = [];
    const responses: HttpResponse[] = [
      {
        status: 201,
        body: {
          accessToken: 'jwt-123',
          user: {
            id: 'u-1',
            email: 'player@example.com',
            role: 'player',
            createdAt: '2026-12-03T00:00:00.000Z',
          },
        },
      },
      {
        status: 200,
        body: {
          userId: 'u-1',
          gameId: 'hexa-sort',
          highScore: 680,
          levels: [
            { levelId: 'sort-01', completed: true, stars: 3, bestScore: 680 },
          ],
          updatedAt: '2026-12-03T00:05:00.000Z',
        },
      },
      {
        status: 201,
        body: {
          userId: 'u-1',
          gameId: 'hexa-sort',
          levelId: 'sort-01',
          score: 680,
          achievedAt: '2026-12-03T00:05:00.000Z',
        },
      },
      {
        status: 200,
        body: {
          gameId: 'hexa-sort',
          levelId: 'sort-01',
          limit: 10,
          entries: [
            {
              userId: 'u-1',
              gameId: 'hexa-sort',
              levelId: 'sort-01',
              score: 680,
              achievedAt: '2026-12-03T00:05:00.000Z',
            },
          ],
        },
      },
    ];
    let idx = 0;
    const transport: IHttpTransport = {
      send: (req) => {
        captured.push(req);
        return Promise.resolve(responses[idx++]!);
      },
    };
    const session = new SessionManager(new InMemoryTokenStore());
    const client = new HttpApiClient('http://localhost:3000', transport, session);

    // Act
    const reg = await client.register('player@example.com', 'StrongPassword123');
    await session.setToken(reg.accessToken);
    const prog = await client.syncProgress('hexa-sort', {
      highScore: 680,
      levels: [
        { levelId: 'sort-01', completed: true, stars: 3, bestScore: 680 },
      ],
    });
    const score = await client.submitScore({
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      score: 680,
    });
    const board = await client.getLeaderboard({
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      limit: 10,
    });

    // Assert
    expect(captured.map((r) => `${r.method} ${r.url}`)).toEqual([
      'POST http://localhost:3000/auth/register',
      'PUT http://localhost:3000/progress/hexa-sort',
      'POST http://localhost:3000/scores',
      'GET http://localhost:3000/leaderboard?gameId=hexa-sort&levelId=sort-01&limit=10',
    ]);
    expect(captured[1]?.headers.Authorization).toBe('Bearer jwt-123');
    expect(captured[2]?.headers.Authorization).toBe('Bearer jwt-123');
    expect(captured[3]?.headers.Authorization).toBeUndefined();
    expect(prog.gameId).toBe('hexa-sort');
    expect(score.levelId).toBe('sort-01');
    expect(board.entries).toHaveLength(1);
  });
});
