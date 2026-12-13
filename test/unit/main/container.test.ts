import { ApplicationError } from '../../../src/application/ApplicationError';
import type { IHttpTransport, ILogger } from '../../../src/application/ports';
import { createContainer } from '../../../src/main/container';

const quietLogger = (): ILogger & { lines: string[] } => {
  const lines: string[] = [];
  return { lines, info: m => void lines.push(m), error: m => void lines.push(m) };
};
const app = (logger = quietLogger()) => ({ logger, c: createContainer({ clock: { now: () => 42 }, logger }) });

describe('composition root with the real games', () => {
  it('should_register_the_four_games_when_container_is_created', () => {
    // Arrange / Act
    const { c } = app();

    // Assert
    expect(c.catalog.ids()).toEqual(['hexa-lines', 'hexa-merge', 'hexa-sort', 'hexa-fit']);
  });

  it('should_play_a_hexa_lines_turn_and_draw_61_cells_when_started_through_the_container', async () => {
    // Arrange
    const { c } = app();
    const game = await c.startGame.execute({ gameId: 'hexa-lines', seed: 7 });
    const tray = (game.state as { tray: ({ cells: unknown[] } | null)[] }).tray;
    const pieceIndex = tray.findIndex(p => p !== null);

    // Act
    const out = await c.applyMove.execute({ sessionId: game.sessionId, move: { pieceIndex, anchor: { q: -2, r: 0 } } });
    const view = c.presenters.view(out.snapshot);

    // Assert
    expect(out.ok).toBe(true);
    expect(view.cells).toHaveLength(61);
    expect(view.cells.some(cell => cell.visual.kind === 'fill')).toBe(true);
    expect(game.supportsUndo).toBe(false);
  });

  it('should_slide_hexa_merge_and_offer_one_undo_when_started_through_the_container', async () => {
    // Arrange
    const { c } = app();
    const game = await c.startGame.execute({ gameId: 'hexa-merge', seed: 7 });
    let played = false;

    // Act
    for (const direction of ['E', 'W', 'NE', 'SW', 'NW', 'SE']) {
      const out = await c.applyMove.execute({ sessionId: game.sessionId, move: { direction } });
      if (out.ok) {
        played = true;
        break;
      }
    }
    const undone = await c.undoMove.execute({ sessionId: game.sessionId });

    // Assert
    expect(played).toBe(true);
    expect(undone.canUndo).toBe(false);
    expect(c.presenters.view(undone).cells).toHaveLength(19);
  });

  it('should_place_a_hexa_sort_stack_and_draw_it_when_started_through_the_container', async () => {
    // Arrange
    const { c } = app();
    const game = await c.startGame.execute({ gameId: 'hexa-sort', seed: 7 });
    const empty = c.presenters.view(game).cells.find(cell => cell.visual.kind === 'empty');
    if (empty === undefined) throw new Error('the Sort board should start with empty cells');

    // Act
    const out = await c.applyMove.execute({ sessionId: game.sessionId, move: { at: empty.coord } });
    const view = c.presenters.view(out.snapshot);

    // Assert
    expect(out.ok).toBe(true);
    expect(view.cells.some(cell => cell.visual.kind === 'stack')).toBe(true);
    expect(game.supportsUndo).toBe(false);
  });

  it('should_trace_and_time_every_use_case_when_aspects_are_composed', async () => {
    // Arrange
    const { c, logger } = app();

    // Act
    await c.startGame.execute({ gameId: 'hexa-merge', seed: 1 });

    // Assert
    expect(logger.lines).toEqual(['→ StartGame', '← StartGame']);
    expect(c.metrics.summary().StartGame?.calls).toBe(1);
  });

  it('should_reject_sync_and_score_submission_with_auth_required_when_not_authenticated', async () => {
    // Arrange
    const { c } = app();

    // Act & Assert
    await expect(c.syncProgress.execute({ gameId: 'hexa-lines' })).rejects.toThrow(new ApplicationError('auth.required'));
    await expect(c.submitScore.execute({ gameId: 'hexa-lines', score: 100 })).rejects.toThrow(new ApplicationError('auth.required'));
  });

  it('should_sync_progress_and_submit_score_when_authenticated_player_finishes_a_level', async () => {
    // Arrange
    const calls: string[] = [];
    const transport: IHttpTransport = {
      send: async request => {
        const url = new URL(request.url);
        calls.push(`${request.method} ${url.pathname}`);
        if (request.method === 'POST' && url.pathname === '/auth/login') {
          return {
            status: 200,
            body: {
              accessToken: 'jwt-container-test',
              user: { id: 'u-1', email: 'player@example.com', role: 'player', createdAt: '2026-12-11T00:00:00.000Z' },
            },
          };
        }
        if (request.method === 'PUT' && url.pathname.startsWith('/progress/')) {
          const gameId = url.pathname.slice('/progress/'.length);
          const body = JSON.parse(request.body ?? '{}') as { highScore: number; levels: unknown[] };
          return {
            status: 200,
            body: { userId: 'u-1', gameId, highScore: body.highScore, levels: body.levels, updatedAt: '2026-12-11T00:00:00.000Z' },
          };
        }
        if (request.method === 'POST' && url.pathname === '/scores') {
          const body = JSON.parse(request.body ?? '{}') as { gameId: string; levelId?: string; score: number };
          return {
            status: 201,
            body: { userId: 'u-1', gameId: body.gameId, levelId: body.levelId ?? null, score: body.score, achievedAt: '2026-12-11T00:00:00.000Z' },
          };
        }
        return { status: 200, body: { gameId: url.searchParams.get('gameId') ?? '', levels: [] } };
      },
    };
    const c = createContainer({
      clock: { now: () => 42 },
      logger: quietLogger(),
      delay: { wait: async () => undefined },
      transport,
      apiBaseUrl: 'https://api.hexablock.test',
    });
    await c.login('player@example.com', 'StrongPassword123');
    calls.length = 0;

    const fitLevels = await c.levels.list('hexa-fit');
    const levelOne = fitLevels[0];
    if (levelOne === undefined) throw new Error('expected fit-01');
    const game = await c.startGame.execute({ gameId: 'hexa-fit', level: levelOne });

    // Act
    await c.applyMove.execute({ sessionId: game.sessionId, move: { type: 'place', pieceId: 'p1', anchor: { q: 0, r: 0 }, rotation: 0 } });
    await c.applyMove.execute({ sessionId: game.sessionId, move: { type: 'place', pieceId: 'p2', anchor: { q: 0, r: 1 }, rotation: 0 } });
    await c.recordResult.execute({ sessionId: game.sessionId });

    // Assert
    expect(calls).toContain('PUT /progress/hexa-fit');
    expect(calls).toContain('POST /scores');
  });
});
