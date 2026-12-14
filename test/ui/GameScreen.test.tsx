import { fireEvent, render, screen, within } from '@testing-library/react-native';
import type { GameScreenView } from '../../src/adapters/viewmodels/GameSessionViewModel';
import { createContainer } from '../../src/main/container';
import { GameScreen, GameSessionScreen } from '../../src/ui/screens/game';
import { radius2ViewModel } from '../doubles/BoardViewModelFixtures';

const t = (key: string): string => key;
const quiet = { info: () => undefined, error: () => undefined };
const createSession = () => createContainer({ clock: { now: () => 42 }, logger: quiet }).createGameSession();
const boardCell = (key: string) => within(screen.getByTestId('game-board')).getByTestId(`hex-cell-${key}`);

const finishedView = (outcome: 'victory' | 'defeat'): GameScreenView => ({
  gameId: 'hexa-merge',
  board: radius2ViewModel(),
  controls: { kind: 'directions', directions: ['E'] },
  score: 120,
  outcome,
  canUndo: false,
  canRedo: false,
  supportsUndo: true,
  supportsRedo: false,
  hintKey: null,
  lastPoints: 0,
  lastEvents: [],
  targetReached: false,
});

const handlers = () => ({ onIntent: jest.fn(), onUndo: jest.fn(), onRedo: jest.fn(), onRestart: jest.fn() });

describe('GameScreen (UI-04)', () => {
  it('should_place_a_lines_piece_and_raise_the_score_when_a_piece_and_a_cell_are_pressed', async () => {
    // Arrange
    await render(<GameSessionScreen createSession={createSession} start={{ gameId: 'hexa-lines', seed: 7 }} t={t} />);
    await screen.findByTestId('tray-item-0');

    // Act
    await fireEvent.press(screen.getByTestId('tray-item-0'));
    await fireEvent.press(boardCell('0,0'));

    // Assert
    expect(Number(screen.getByTestId('game-score').props.children)).toBeGreaterThan(0);
    expect(screen.queryByTestId('game-undo')).toBeNull();
  });

  it('should_show_the_hint_key_when_a_cell_is_pressed_before_choosing_a_piece', async () => {
    // Arrange
    await render(<GameSessionScreen createSession={createSession} start={{ gameId: 'hexa-lines', seed: 7 }} t={t} />);
    await screen.findByTestId('tray-item-0');

    // Act
    await fireEvent.press(boardCell('0,0'));

    // Assert
    expect(screen.getByTestId('game-hint').props.children).toBe('input.pickPieceFirst');
  });

  it('should_show_six_direction_buttons_and_an_undo_button_when_merge_is_played', async () => {
    // Arrange
    await render(<GameSessionScreen createSession={createSession} start={{ gameId: 'hexa-merge', seed: 7 }} t={t} />);
    await screen.findByTestId('direction-E');

    // Act
    for (const direction of ['E', 'W', 'NE', 'SW', 'NW', 'SE']) await fireEvent.press(screen.getByTestId(`direction-${direction}`));

    // Assert
    expect(screen.getAllByTestId(/^direction-/)).toHaveLength(6);
    expect(screen.getByTestId('game-undo')).toBeTruthy();
    expect(screen.queryByTestId('game-redo')).toBeNull();
  });

  it('should_show_the_offered_stack_when_sort_is_started', async () => {
    // Arrange / Act
    await render(<GameSessionScreen createSession={createSession} start={{ gameId: 'hexa-sort', seed: 7 }} t={t} />);

    // Assert
    expect(await screen.findByTestId('offer-item')).toBeTruthy();
    expect(screen.getByTestId('offer-rules')).toBeTruthy();
  });

  it('should_rotate_and_place_fit_pieces_until_the_level_is_won_when_played_by_taps', async () => {
    // Arrange
    const c = createContainer({ clock: { now: () => 0 }, logger: quiet });
    const level = await c.levels.get('hexa-fit', 'fit-01');
    if (level === undefined) throw new Error('fit-01 should be bundled');
    await render(<GameSessionScreen createSession={c.createGameSession} start={{ gameId: 'hexa-fit', level }} t={t} onNextLevel={jest.fn()} />);
    await screen.findByTestId('tray-rotate');

    // Act
    await fireEvent.press(screen.getByTestId('tray-item-0'));
    await fireEvent.press(boardCell('0,0'));
    await fireEvent.press(screen.getByTestId('tray-item-1'));
    await fireEvent.press(boardCell('0,1'));

    // Assert
    expect(screen.getByTestId('game-victory')).toBeTruthy();
    expect(screen.getByTestId('game-next-level')).toBeTruthy();
    expect(screen.getByTestId('game-redo')).toBeTruthy();
  });

  it('should_offer_retry_and_call_restart_when_the_game_is_lost', async () => {
    // Arrange
    const h = handlers();
    await render(<GameScreen view={finishedView('defeat')} t={t} {...h} />);

    // Act
    await fireEvent.press(screen.getByTestId('game-retry'));

    // Assert
    expect(screen.getByTestId('game-defeat')).toBeTruthy();
    expect(h.onRestart).toHaveBeenCalledTimes(1);
  });

  it('should_offer_the_next_level_when_a_level_is_won', async () => {
    // Arrange
    const h = handlers();
    const onNextLevel = jest.fn();
    await render(<GameScreen view={finishedView('victory')} t={t} {...h} onNextLevel={onNextLevel} />);

    // Act
    await fireEvent.press(screen.getByTestId('game-next-level'));

    // Assert
    expect(screen.getByTestId('game-victory')).toBeTruthy();
    expect(onNextLevel).toHaveBeenCalledTimes(1);
  });

  it('should_hide_the_target_banner_when_the_player_keeps_playing', async () => {
    // Arrange
    const h = handlers();
    await render(<GameScreen view={{ ...finishedView('defeat'), outcome: 'playing', targetReached: true }} t={t} {...h} />);

    // Act
    await fireEvent.press(screen.getByTestId('game-continue'));

    // Assert
    expect(screen.queryByTestId('game-target')).toBeNull();
  });
});
