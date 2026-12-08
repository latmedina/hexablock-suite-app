import { fireEvent, render, screen } from '@testing-library/react-native';
import { createTranslator } from '../../src/infrastructure/i18n/messages';
import { GameMenuScreen } from '../../src/ui/screens/menu';

describe('GameMenuScreen (UI-01)', () => {
  it('should_show_one_card_per_game_and_open_the_pressed_one_when_a_card_is_pressed', async () => {
    // Arrange
    const onPick = jest.fn();
    await render(
      <GameMenuScreen gameIds={['hexa-lines', 'hexa-merge', 'hexa-sort']} t={createTranslator('es')} onPick={onPick} onToggleLanguage={jest.fn()} />,
    );

    // Act
    await fireEvent.press(screen.getByTestId('menu-hexa-merge'));

    // Assert
    expect(screen.getAllByTestId(/^menu-hexa-/)).toHaveLength(3);
    expect(screen.getByText('Elige un juego')).toBeTruthy();
    expect(onPick).toHaveBeenCalledWith('hexa-merge');
  });

  it('should_ask_to_switch_language_when_the_language_button_is_pressed', async () => {
    // Arrange
    const onToggleLanguage = jest.fn();
    await render(<GameMenuScreen gameIds={['hexa-lines']} t={createTranslator('en')} onPick={jest.fn()} onToggleLanguage={onToggleLanguage} />);

    // Act
    await fireEvent.press(screen.getByTestId('menu-language'));

    // Assert
    expect(screen.getByText('Choose a game')).toBeTruthy();
    expect(onToggleLanguage).toHaveBeenCalledTimes(1);
  });
});
