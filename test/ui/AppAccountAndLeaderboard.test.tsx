import { fireEvent, render, screen } from '@testing-library/react-native';
import { AppShell } from '../../App';
import type {
  HttpRequest,
  HttpResponse,
  IHttpTransport,
  RemoteLeaderboardEntry,
  RemoteProgress,
  RemoteProgressPayload,
} from '../../src/application/ports';
import type { LevelDefinition } from '../../src/domain/IVariantFactory';
import { InMemoryKeyValueStorage } from '../../src/infrastructure/storage/InMemoryKeyValueStorage';
import { createContainer } from '../../src/main/container';
import { boardCell } from './appHarness';

afterEach(() => jest.restoreAllMocks());

class FakeApiTransport implements IHttpTransport {
  readonly requests: HttpRequest[] = [];
  readonly progressByGame = new Map<string, RemoteProgress>();
  readonly scores: RemoteLeaderboardEntry[] = [];
  readonly remoteLevelsByGame = new Map<string, readonly LevelDefinition<unknown>[]>();
  validPassword = 'StrongPassword123';
  currentUsername = 'LuisPro';

  async send(request: HttpRequest): Promise<HttpResponse> {
    this.requests.push(request);
    const url = new URL(request.url);

    if (request.method === 'POST' && (url.pathname === '/auth/login' || url.pathname === '/auth/register')) {
      const body = JSON.parse(request.body ?? '{}') as { email: string; password: string; username?: string };
      if (body.password !== this.validPassword) {
        return { status: 401, body: { status: 401 } };
      }
      if (body.username !== undefined && body.username.trim().length > 0) {
        this.currentUsername = body.username.trim();
      }
      return {
        status: url.pathname === '/auth/register' ? 201 : 200,
        body: {
          accessToken: 'jwt-app-test',
          user: {
            id: 'player-1',
            email: body.email,
            username: this.currentUsername,
            role: 'player',
            createdAt: '2026-12-11T00:00:00.000Z',
          },
        },
      };
    }

    if (request.method === 'PUT' && url.pathname.startsWith('/progress/')) {
      if (request.headers.Authorization !== 'Bearer jwt-app-test') {
        return { status: 401, body: { status: 401 } };
      }
      const gameId = decodeURIComponent(url.pathname.slice('/progress/'.length));
      const incoming = JSON.parse(request.body ?? '{}') as RemoteProgressPayload;
      const existing = this.progressByGame.get(gameId);
      const levelMap = new Map((existing?.levels ?? []).map(level => [level.levelId, level]));
      for (const level of incoming.levels) {
        const prev = levelMap.get(level.levelId);
        levelMap.set(level.levelId, {
          levelId: level.levelId,
          completed: (prev?.completed ?? false) || level.completed,
          stars: Math.max(prev?.stars ?? 0, level.stars),
          bestScore: Math.max(prev?.bestScore ?? 0, level.bestScore),
        });
      }
      const merged: RemoteProgress = {
        userId: 'player-1',
        gameId,
        highScore: Math.max(existing?.highScore ?? 0, incoming.highScore),
        levels: [...levelMap.values()],
        updatedAt: '2026-12-11T01:00:00.000Z',
      };
      this.progressByGame.set(gameId, merged);
      return { status: 200, body: merged };
    }

    if (request.method === 'POST' && url.pathname === '/scores') {
      if (request.headers.Authorization !== 'Bearer jwt-app-test') {
        return { status: 401, body: { status: 401 } };
      }
      const body = JSON.parse(request.body ?? '{}') as { gameId: string; levelId?: string; score: number };
      const entry: RemoteLeaderboardEntry = {
        userId: 'player-1',
        username: this.currentUsername,
        gameId: body.gameId,
        levelId: body.levelId ?? null,
        score: body.score,
        achievedAt: '2026-12-11T01:05:00.000Z',
      };
      this.scores.push(entry);
      return { status: 201, body: entry };
    }

    if (request.method === 'GET' && url.pathname === '/leaderboard') {
      const gameId = url.searchParams.get('gameId') ?? '';
      const levelId = url.searchParams.get('levelId');
      const limit = Number(url.searchParams.get('limit') ?? '20');
      const entries = this.scores
        .filter(
          entry =>
            entry.gameId === gameId &&
            (levelId ? entry.levelId === levelId : entry.levelId === null),
        )
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
      return {
        status: 200,
        body: { gameId, levelId: levelId ?? null, limit, entries },
      };
    }

    if (request.method === 'GET' && url.pathname === '/levels') {
      const gameId = url.searchParams.get('gameId') ?? '';
      return {
        status: 200,
        body: { gameId, levels: this.remoteLevelsByGame.get(gameId) ?? [] },
      };
    }

    return { status: 404, body: { status: 404 } };
  }
}

const renderConnectedApp = async (transport: FakeApiTransport) => {
  jest.spyOn(Date, 'now').mockReturnValue(42);
  jest.spyOn(console, 'info').mockImplementation(() => undefined);
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const container = createContainer({
    clock: { now: () => 42 },
    logger: { info: () => undefined, error: () => undefined },
    delay: { wait: async () => undefined },
    storage: new InMemoryKeyValueStorage(),
    transport,
    apiBaseUrl: 'https://api.hexablock.test',
  });
  await render(<AppShell container={container} />);
  return container;
};

describe('App account, sync and leaderboard integration (SYNC-01 / #52)', () => {
  it('should_sign_in_sync_remote_progress_and_unlock_levels_when_logging_in_from_menu', async () => {
    // Arrange
    const transport = new FakeApiTransport();
    transport.progressByGame.set('hexa-fit', {
      userId: 'player-1',
      gameId: 'hexa-fit',
      highScore: 1000,
      levels: [
        { levelId: 'fit-01', completed: true, stars: 3, bestScore: 1000 },
        { levelId: 'fit-02', completed: true, stars: 2, bestScore: 860 },
      ],
      updatedAt: '2026-12-11T00:00:00.000Z',
    });
    await renderConnectedApp(transport);

    // Act
    await fireEvent.press(screen.getByTestId('menu-account'));
    await fireEvent.changeText(screen.getByTestId('auth-email-input'), 'luis@example.com');
    await fireEvent.changeText(screen.getByTestId('auth-password-input'), 'StrongPassword123');
    await fireEvent.press(screen.getByTestId('auth-submit-button'));
    await screen.findByTestId('account-email');
    await fireEvent.press(screen.getByTestId('account-back'));
    await fireEvent.press(screen.getByTestId('menu-hexa-fit'));
    await screen.findByText('Completados 2/15');

    // Assert
    expect(screen.getByTestId('level-stars-fit-01').props.children).toBe('★★★');
    expect(screen.getByTestId('level-stars-fit-02').props.children).toBe('★★☆');
    expect(screen.getByTestId('level-fit-03').props.accessibilityState?.disabled).toBe(false);
    expect(screen.getByTestId('level-fit-04').props.accessibilityState?.disabled).toBe(true);
  });

  it('should_show_submitted_score_in_leaderboard_without_mixing_games_when_registered_player_wins_fit_level_one', async () => {
    // Arrange
    const transport = new FakeApiTransport();
    await renderConnectedApp(transport);

    // Act: register with username, win fit-01, then check leaderboard for hexa-fit/fit-01 vs hexa-sort
    await fireEvent.press(screen.getByTestId('menu-account'));
    await fireEvent.press(screen.getByTestId('auth-toggle-mode'));
    await fireEvent.changeText(screen.getByTestId('auth-username-input'), 'HexaKing');
    await fireEvent.changeText(screen.getByTestId('auth-email-input'), 'newplayer@example.com');
    await fireEvent.changeText(screen.getByTestId('auth-password-input'), 'StrongPassword123');
    await fireEvent.press(screen.getByTestId('auth-submit-button'));
    await screen.findByTestId('account-username');
    await fireEvent.press(screen.getByTestId('account-back'));

    await fireEvent.press(screen.getByTestId('menu-hexa-fit'));
    await fireEvent.press(screen.getByTestId('level-fit-01'));
    await screen.findByTestId('tray-item-0');
    await fireEvent.press(screen.getByTestId('tray-item-0'));
    await fireEvent.press(boardCell('0,0'));
    await fireEvent.press(screen.getByTestId('tray-item-1'));
    await fireEvent.press(boardCell('0,1'));
    await screen.findByTestId('game-victory');

    await fireEvent.press(screen.getByTestId('game-back'));
    await fireEvent.press(screen.getByTestId('levels-back'));
    await fireEvent.press(screen.getByTestId('menu-leaderboard'));
    await fireEvent.press(screen.getByTestId('leaderboard-game-hexa-fit'));
    await fireEvent.changeText(screen.getByTestId('leaderboard-level-input'), 'fit-01');
    const fitRow = await screen.findByTestId('leaderboard-row-1');
    const displayedName = screen.getByText('HexaKing');

    // Switch to another game to confirm rankings are never mixed
    await fireEvent.press(screen.getByTestId('leaderboard-game-hexa-sort'));
    const emptySort = await screen.findByTestId('leaderboard-empty');

    // Assert
    expect(fitRow).toBeTruthy();
    expect(displayedName).toBeTruthy();
    expect(emptySort).toBeTruthy();
    expect(transport.scores).toHaveLength(1);
    expect(transport.scores[0]?.gameId).toBe('hexa-fit');
    expect(transport.scores[0]?.levelId).toBe('fit-01');
    expect(transport.scores[0]?.username).toBe('HexaKing');
  });

  it('should_show_localized_error_on_wrong_password_and_allow_sign_out_when_authenticated', async () => {
    // Arrange
    const transport = new FakeApiTransport();
    await renderConnectedApp(transport);
    await fireEvent.press(screen.getByTestId('menu-account'));

    // Act: fail with wrong password first
    await fireEvent.changeText(screen.getByTestId('auth-email-input'), 'luis@example.com');
    await fireEvent.changeText(screen.getByTestId('auth-password-input'), 'WrongPassword');
    await fireEvent.press(screen.getByTestId('auth-submit-button'));
    const errorText = await screen.findByTestId('auth-error');

    // Succeed with valid password then sign out
    await fireEvent.changeText(screen.getByTestId('auth-password-input'), 'StrongPassword123');
    await fireEvent.press(screen.getByTestId('auth-submit-button'));
    await screen.findByTestId('account-email');
    await fireEvent.press(screen.getByTestId('account-logout-button'));
    const headingAfterLogout = await screen.findByTestId('auth-heading');

    // Assert
    expect(errorText.props.children).toBe('Credenciales inválidas o sesión expirada');
    expect(headingAfterLogout).toBeTruthy();
  });

  it('should_use_saved_api_url_and_refresh_remote_levels_when_updated_in_settings_and_synced', async () => {
    // Arrange
    const transport = new FakeApiTransport();
    const container = await renderConnectedApp(transport);
    const bundledFit = await container.levels.list('hexa-fit');
    const updatedLevelOne = { ...bundledFit[0]!, version: 2 };
    transport.remoteLevelsByGame.set('hexa-fit', [updatedLevelOne, ...bundledFit.slice(1)]);

    // Act: update API URL in Settings
    await fireEvent.press(screen.getByTestId('menu-settings'));
    await fireEvent.changeText(screen.getByTestId('settings-api-url'), 'http://192.168.1.50:3000/');
    await fireEvent.press(screen.getByTestId('settings-api-url-save'));
    const savedHint = await screen.findByTestId('settings-api-url-saved');
    await fireEvent.press(screen.getByTestId('settings-back'));

    // Log in and tap Sync Now
    await fireEvent.press(screen.getByTestId('menu-account'));
    await fireEvent.changeText(screen.getByTestId('auth-email-input'), 'luis@example.com');
    await fireEvent.changeText(screen.getByTestId('auth-password-input'), 'StrongPassword123');
    await fireEvent.press(screen.getByTestId('auth-submit-button'));
    await screen.findByTestId('account-sync-button');
    await fireEvent.press(screen.getByTestId('account-sync-button'));
    await screen.findByText('Progreso y niveles sincronizados');

    const latestFit = await container.levels.list('hexa-fit');

    // Assert
    expect(savedHint.props.children).toBe('URL guardada');
    expect(transport.requests.some(req => req.url.startsWith('http://192.168.1.50:3000/auth/login'))).toBe(true);
    expect(latestFit[0]?.version).toBe(2);
  });
});
