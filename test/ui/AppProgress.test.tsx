import { fireEvent, screen } from '@testing-library/react-native';
import { boardCell, renderApp } from './appHarness';

afterEach(() => jest.restoreAllMocks());

const winFitLevelOne = async (): Promise<void> => {
  await fireEvent.press(screen.getByTestId('menu-hexa-fit'));
  await fireEvent.press(screen.getByTestId('level-fit-01'));
  await screen.findByTestId('tray-item-0');
  await fireEvent.press(screen.getByTestId('tray-item-0'));
  await fireEvent.press(boardCell('0,0'));
  await fireEvent.press(screen.getByTestId('tray-item-1'));
  await fireEvent.press(boardCell('0,1'));
};

describe('App progress, locks and settings (UI-01, DATA-01)', () => {
  it('should_show_progress_and_lock_every_level_after_the_first_when_nothing_was_played', async () => {
    // Arrange
    await renderApp();

    // Act
    await fireEvent.press(screen.getByTestId('menu-hexa-fit'));

    // Assert
    expect(screen.getByTestId('levels-progress').props.children).toBe('Completados 0/15');
    expect(screen.getByTestId('level-fit-01').props.accessibilityState?.disabled).toBe(false);
    expect(screen.getByTestId('level-fit-02').props.accessibilityState?.disabled).toBe(true);
  });

  it('should_show_three_stars_and_unlock_level_two_when_level_one_is_won_and_the_grid_is_reopened', async () => {
    // Arrange
    await renderApp();
    await winFitLevelOne();

    // Act
    await fireEvent.press(screen.getByTestId('game-back'));
    await screen.findByText('Completados 1/15');

    // Assert
    expect(screen.getByTestId('level-stars-fit-01').props.children).toBe('★★★');
    expect(screen.getByTestId('level-fit-02').props.accessibilityState?.disabled).toBe(false);
    expect(screen.getByTestId('level-fit-03').props.accessibilityState?.disabled).toBe(true);
  });

  it('should_turn_music_and_effects_off_and_go_back_home_when_settings_are_used', async () => {
    // Arrange
    await renderApp();
    await fireEvent.press(screen.getByTestId('menu-settings'));

    // Act
    await fireEvent(screen.getByTestId('settings-music'), 'valueChange', false);
    await fireEvent(screen.getByTestId('settings-effects'), 'valueChange', false);

    // Assert
    expect(screen.getByTestId('settings-music').props.value).toBe(false);
    expect(screen.getByTestId('settings-effects').props.value).toBe(false);
    await fireEvent.press(screen.getByTestId('settings-back'));
    expect(screen.getByText('Elige un juego')).toBeTruthy();
  });

  it('should_switch_the_language_when_it_is_changed_in_settings', async () => {
    // Arrange
    await renderApp();
    await fireEvent.press(screen.getByTestId('menu-settings'));

    // Act
    await fireEvent.press(screen.getByTestId('settings-language'));

    // Assert
    expect(screen.getByText('Settings')).toBeTruthy();
    expect(screen.getByText('Background music')).toBeTruthy();
  });
});
