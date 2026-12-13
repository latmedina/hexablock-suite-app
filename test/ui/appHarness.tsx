import { render, screen, within } from '@testing-library/react-native';
import App from '../../App';

/**
 * Renders the real app shell (App.tsx) with a fixed clock, so endless games use a fixed seed,
 * and a quiet console. The async render also lets the shell finish its bundled level load.
 */
export const renderApp = async (): Promise<void> => {
  jest.spyOn(Date, 'now').mockReturnValue(42);
  jest.spyOn(console, 'info').mockImplementation(() => undefined);
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  await render(<App />);
};

/** A cell of the board shown on the game screen. */
export const boardCell = (key: string) => within(screen.getByTestId('game-board')).getByTestId(`hex-cell-${key}`);

/** Every registered game, by menu card id. */
export const ALL_GAMES = ['hexa-lines', 'hexa-fit', 'hexa-sort', 'hexa-merge'] as const;
