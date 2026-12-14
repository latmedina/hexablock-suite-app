import { fireEvent, render, screen } from '@testing-library/react-native';
import {
  LeaderboardScreen,
  LoginScreen,
} from '../../src/ui/screens/account';

const identityT = (key: string): string => key;

describe('Account and Leaderboard screens (SYNC-01 / #52)', () => {
  it('should_toggle_register_mode_and_submit_credentials_when_using_login_screen', async () => {
    // Arrange
    const onSubmit = jest.fn();
    await render(<LoginScreen t={identityT} onSubmit={onSubmit} />);

    // Act
    await fireEvent.press(screen.getByTestId('auth-toggle-mode'));
    await fireEvent.changeText(
      screen.getByTestId('auth-email-input'),
      'player@example.com',
    );
    await fireEvent.changeText(
      screen.getByTestId('auth-password-input'),
      'StrongPassword123',
    );
    await fireEvent.press(screen.getByTestId('auth-submit-button'));

    // Assert
    expect(onSubmit).toHaveBeenCalledWith({
      email: 'player@example.com',
      password: 'StrongPassword123',
      mode: 'register',
    });
  });

  it('should_render_ranking_rows_and_switch_game_and_level_filters_when_using_leaderboard_screen', async () => {
    // Arrange
    const onSelectGame = jest.fn();
    const onChangeLevel = jest.fn();
    await render(
      <LeaderboardScreen
        t={identityT}
        games={[
          { gameId: 'hexa-lines', labelKey: 'games.lines' },
          { gameId: 'hexa-sort', labelKey: 'games.sort' },
        ]}
        selectedGameId="hexa-sort"
        levelId="sort-01"
        entries={[
          {
            rank: 1,
            userId: 'alice',
            score: 680,
            achievedAt: '2026-12-03T01:00:00.000Z',
          },
          {
            rank: 2,
            userId: 'bob',
            score: 520,
            achievedAt: '2026-12-03T01:05:00.000Z',
          },
        ]}
        onSelectGame={onSelectGame}
        onChangeLevel={onChangeLevel}
      />,
    );

    // Act
    await fireEvent.press(screen.getByTestId('leaderboard-game-hexa-lines'));
    await fireEvent.changeText(
      screen.getByTestId('leaderboard-level-input'),
      'sort-02',
    );

    // Assert
    expect(screen.getAllByTestId(/^leaderboard-row-/)).toHaveLength(2);
    expect(onSelectGame).toHaveBeenCalledWith('hexa-lines');
    expect(onChangeLevel).toHaveBeenCalledWith('sort-02');
  });

  it('should_show_server_wakeup_hint_when_account_or_leaderboard_is_loading', async () => {
    // Arrange & Act
    await render(<LoginScreen t={identityT} onSubmit={jest.fn()} loading />);

    // Assert
    expect(screen.getByTestId('auth-loading-hint').props.children).toBe('api.wakingServer');

    // Act
    await render(
      <LeaderboardScreen
        t={identityT}
        games={[{ gameId: 'hexa-lines', labelKey: 'game.hexa-lines' }]}
        selectedGameId="hexa-lines"
        entries={[]}
        loading
        onSelectGame={jest.fn()}
      />,
    );

    // Assert
    expect(screen.getByTestId('leaderboard-loading-hint').props.children).toBe('api.wakingServer');
  });
});
