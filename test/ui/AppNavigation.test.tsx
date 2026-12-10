import { fireEvent, screen } from '@testing-library/react-native';
import { ALL_GAMES, renderApp } from './appHarness';

afterEach(() => jest.restoreAllMocks());

const levelGames = [
  { gameId: 'hexa-fit', count: 15, first: 'fit-01', last: 'fit-15' },
  { gameId: 'hexa-sort', count: 10, first: 'sort-01', last: 'sort-10' },
] as const;

const endlessGames = ['hexa-lines', 'hexa-merge'] as const;

describe('App navigation: menu (UI-05, #47)', () => {
  it('should_show_one_card_per_game_when_the_app_starts', async () => {
    // Arrange / Act
    await renderApp();

    // Assert
    expect(screen.getAllByTestId(/^menu-hexa-/)).toHaveLength(ALL_GAMES.length);
    for (const gameId of ALL_GAMES) expect(screen.getByTestId(`menu-${gameId}`)).toBeTruthy();
  });
});

describe.each(levelGames)('App navigation: level game $gameId (UI-05, #47)', ({ gameId, count, first, last }) => {
  it('should_open_the_level_grid_when_the_game_card_is_pressed', async () => {
    // Arrange
    await renderApp();

    // Act
    await fireEvent.press(screen.getByTestId(`menu-${gameId}`));

    // Assert
    expect(screen.getByText('Elige un nivel')).toBeTruthy();
    expect(screen.getAllByTestId(/^level-(fit|sort)-/)).toHaveLength(count);
    expect(screen.getByTestId(`level-${first}`)).toBeTruthy();
    expect(screen.getByTestId(`level-${last}`)).toBeTruthy();
    expect(screen.queryByTestId('menu-language')).toBeNull();
  });

  it('should_open_the_game_screen_when_a_level_is_pressed', async () => {
    // Arrange
    await renderApp();
    await fireEvent.press(screen.getByTestId(`menu-${gameId}`));

    // Act
    await fireEvent.press(screen.getByTestId(`level-${first}`));

    // Assert
    expect(await screen.findByTestId('game-board')).toBeTruthy();
    expect(screen.getByTestId('game-exit')).toBeTruthy();
    expect(screen.queryByText('Elige un nivel')).toBeNull();
  });

  it('should_return_to_the_level_grid_when_the_game_exit_is_pressed', async () => {
    // Arrange
    await renderApp();
    await fireEvent.press(screen.getByTestId(`menu-${gameId}`));
    await fireEvent.press(screen.getByTestId(`level-${first}`));
    await screen.findByTestId('game-exit');

    // Act
    await fireEvent.press(screen.getByTestId('game-exit'));

    // Assert
    expect(screen.getByText('Elige un nivel')).toBeTruthy();
    expect(screen.queryByTestId('game-board')).toBeNull();
  });

  it('should_return_to_the_menu_when_the_level_grid_back_is_pressed', async () => {
    // Arrange
    await renderApp();
    await fireEvent.press(screen.getByTestId(`menu-${gameId}`));

    // Act
    await fireEvent.press(screen.getByTestId('levels-back'));

    // Assert
    expect(screen.getByText('Elige un juego')).toBeTruthy();
    expect(screen.getAllByTestId(/^menu-hexa-/)).toHaveLength(ALL_GAMES.length);
  });
});

describe.each(endlessGames)('App navigation: endless game %s (UI-05, #47)', gameId => {
  it('should_open_the_game_screen_directly_when_the_game_card_is_pressed', async () => {
    // Arrange
    await renderApp();

    // Act
    await fireEvent.press(screen.getByTestId(`menu-${gameId}`));

    // Assert
    expect(await screen.findByTestId('game-board')).toBeTruthy();
    expect(screen.queryByText('Elige un nivel')).toBeNull();
    expect(screen.queryAllByTestId(/^level-/)).toHaveLength(0);
  });

  it('should_return_to_the_menu_when_the_game_exit_is_pressed', async () => {
    // Arrange
    await renderApp();
    await fireEvent.press(screen.getByTestId(`menu-${gameId}`));
    await screen.findByTestId('game-exit');

    // Act
    await fireEvent.press(screen.getByTestId('game-exit'));

    // Assert
    expect(screen.getByText('Elige un juego')).toBeTruthy();
    expect(screen.queryByTestId('game-board')).toBeNull();
  });
});
