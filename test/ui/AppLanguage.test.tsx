import { fireEvent, screen } from '@testing-library/react-native';
import { renderApp } from './appHarness';

afterEach(() => jest.restoreAllMocks());

describe('App language switch (UI-05, I18N-01, #47)', () => {
  it('should_show_spanish_texts_when_the_app_starts', async () => {
    // Arrange / Act
    await renderApp();

    // Assert
    expect(screen.getByText('Elige un juego')).toBeTruthy();
    expect(screen.getByText('English')).toBeTruthy();
    expect(screen.getByText('Cubre la figura con todas las piezas.')).toBeTruthy();
  });

  it('should_show_english_texts_when_the_language_button_is_pressed', async () => {
    // Arrange
    await renderApp();

    // Act
    await fireEvent.press(screen.getByTestId('menu-language'));

    // Assert
    expect(screen.getByText('Choose a game')).toBeTruthy();
    expect(screen.getByText('Español')).toBeTruthy();
    expect(screen.getByText('Cover the figure with every piece.')).toBeTruthy();
    expect(screen.queryByText('Elige un juego')).toBeNull();
  });

  it('should_return_to_spanish_when_the_language_button_is_pressed_twice', async () => {
    // Arrange
    await renderApp();

    // Act
    await fireEvent.press(screen.getByTestId('menu-language'));
    await fireEvent.press(screen.getByTestId('menu-language'));

    // Assert
    expect(screen.getByText('Elige un juego')).toBeTruthy();
    expect(screen.queryByText('Choose a game')).toBeNull();
  });

  it('should_keep_english_on_the_level_and_game_screens_when_english_was_chosen_in_the_menu', async () => {
    // Arrange
    await renderApp();
    await fireEvent.press(screen.getByTestId('menu-language'));

    // Act
    await fireEvent.press(screen.getByTestId('menu-hexa-fit'));
    const levelTitle = screen.getByText('Choose a level');
    await fireEvent.press(screen.getByTestId('level-fit-01'));
    await screen.findByTestId('game-score');

    // Assert
    expect(levelTitle).toBeTruthy();
    expect(screen.getByText('Score')).toBeTruthy();
    expect(screen.getByText('Restart')).toBeTruthy();
    expect(screen.getByText('Menu')).toBeTruthy();
    expect(screen.queryByText('Puntaje')).toBeNull();
  });
});
