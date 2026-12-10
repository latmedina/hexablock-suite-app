import { fireEvent, screen } from '@testing-library/react-native';
import { boardCell, renderApp } from './appHarness';

afterEach(() => jest.restoreAllMocks());

/** Opens Hexa Fit level fit-01 through the menu and the level grid. */
const openFitLevelOne = async (): Promise<void> => {
  await renderApp();
  await fireEvent.press(screen.getByTestId('menu-hexa-fit'));
  await fireEvent.press(screen.getByTestId('level-fit-01'));
  await screen.findByTestId('tray-item-0');
};

/** The tap sequence that solves fit-01 (same moves as GameScreen.test.tsx). */
const winFitLevelOne = async (): Promise<void> => {
  await fireEvent.press(screen.getByTestId('tray-item-0'));
  await fireEvent.press(boardCell('0,0'));
  await fireEvent.press(screen.getByTestId('tray-item-1'));
  await fireEvent.press(boardCell('0,1'));
};

describe('App game overlays (UI-04, #47)', () => {
  it('should_show_the_victory_overlay_when_a_level_is_solved', async () => {
    // Arrange
    await openFitLevelOne();

    // Act
    await winFitLevelOne();

    // Assert
    expect(screen.getByTestId('game-victory')).toBeTruthy();
    expect(screen.getByText('¡Ganaste!')).toBeTruthy();
    expect(screen.getByTestId('game-next-level')).toBeTruthy();
    expect(screen.getByTestId('game-retry')).toBeTruthy();
    expect(screen.getByTestId('game-back')).toBeTruthy();
  });

  it('should_open_the_next_level_without_the_overlay_when_next_level_is_pressed', async () => {
    // Arrange
    await openFitLevelOne();
    await winFitLevelOne();

    // Act
    await fireEvent.press(screen.getByTestId('game-next-level'));
    await screen.findByTestId('tray-item-0');

    // Assert
    expect(screen.queryByTestId('game-victory')).toBeNull();
    expect(screen.getByTestId('game-score').props.children).toBe(0);
  });

  it('should_return_to_the_level_grid_when_the_victory_menu_button_is_pressed', async () => {
    // Arrange
    await openFitLevelOne();
    await winFitLevelOne();

    // Act
    await fireEvent.press(screen.getByTestId('game-back'));

    // Assert
    expect(screen.getByText('Elige un nivel')).toBeTruthy();
    expect(screen.queryByTestId('game-victory')).toBeNull();
  });

  it('should_hide_the_victory_overlay_and_reset_the_score_when_play_again_is_pressed', async () => {
    // Arrange
    await openFitLevelOne();
    await winFitLevelOne();

    // Act
    await fireEvent.press(screen.getByTestId('game-retry'));
    await screen.findByTestId('tray-item-0');

    // Assert
    expect(screen.queryByTestId('game-victory')).toBeNull();
    expect(screen.getByTestId('game-score').props.children).toBe(0);
  });

  it('should_reset_the_score_to_zero_when_restart_is_pressed_after_a_move', async () => {
    // Arrange
    await renderApp();
    await fireEvent.press(screen.getByTestId('menu-hexa-lines'));
    await screen.findByTestId('tray-item-0');
    await fireEvent.press(screen.getByTestId('tray-item-0'));
    await fireEvent.press(boardCell('0,0'));
    const scoreAfterMove = Number(screen.getByTestId('game-score').props.children);

    // Act
    await fireEvent.press(screen.getByTestId('game-restart'));

    // Assert
    expect(scoreAfterMove).toBeGreaterThan(0);
    expect(Number(screen.getByTestId('game-score').props.children)).toBe(0);
  });
});
