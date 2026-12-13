import { FitInputAdapter } from '../../../src/adapters/input/FitInputAdapter';
import { FitCellPresenter, fitPieceColor } from '../../../src/adapters/presenters/FitCellPresenter';
import { HexaFitFactory } from '../../../src/domain/variants/hexa-fit/HexaFitFactory';
import type { FitState } from '../../../src/domain/variants/hexa-fit/HexaFitTypes';
import { BundledLevelRepository } from '../../../src/infrastructure/levels/BundledLevelRepository';

const engine = async () => {
  const level = await new BundledLevelRepository().get('hexa-fit', 'fit-03');
  if (level === undefined) throw new Error('fit-03 should be bundled');
  return new HexaFitFactory().createEngine({ seed: 1, clock: { now: () => 0 }, level });
};

describe('FitInputAdapter', () => {
  const adapter = new FitInputAdapter();

  it('should_show_every_free_piece_with_a_rotate_button_when_controls_are_requested', async () => {
    // Arrange
    const game = await engine();

    // Act
    const controls = adapter.controls(game.state, null);

    // Assert
    if (controls.kind !== 'tray') throw new Error('Fit shows a tray');
    expect(controls.rotatable).toBe(true);
    expect(controls.items).toHaveLength((game.state as FitState).pieces.length);
    expect(controls.items.every(item => item !== null)).toBe(true);
  });

  it('should_rotate_the_selected_piece_and_keep_it_selected_when_rotate_is_pressed', async () => {
    // Arrange
    const game = await engine();

    // Act
    const result = adapter.interpret(game.state, 0, { type: 'rotate' });

    // Assert
    expect(result).toEqual({ kind: 'move', move: { type: 'rotate', pieceId: 'p1' }, keepSelection: true });
  });

  it('should_place_the_selected_piece_with_its_orientation_when_a_free_cell_is_pressed', async () => {
    // Arrange
    const game = await engine();

    // Act
    const result = adapter.interpret(game.state, 1, { type: 'pressCell', coord: { q: 0, r: 0 } });

    // Assert
    expect(result).toEqual({ kind: 'move', move: { type: 'place', pieceId: 'p2', rotation: 0, anchor: { q: 0, r: 0 } } });
  });

  it('should_take_a_piece_back_and_leave_its_slot_empty_when_its_cell_is_pressed', async () => {
    // Arrange
    const game = await engine();
    game.play({ type: 'place', pieceId: 'p1', rotation: 0, anchor: { q: 0, r: 0 } });

    // Act
    const result = adapter.interpret(game.state, null, { type: 'pressCell', coord: { q: 0, r: 0 } });
    const controls = adapter.controls(game.state, null);

    // Assert
    expect(result).toEqual({ kind: 'move', move: { type: 'remove', pieceId: 'p1' } });
    expect(controls.kind === 'tray' && controls.items[0]).toBeNull();
  });

  it('should_ask_for_a_piece_when_a_free_cell_is_pressed_without_selection', async () => {
    // Arrange
    const game = await engine();

    // Act
    const result = adapter.interpret(game.state, null, { type: 'pressCell', coord: { q: 0, r: 0 } });

    // Assert
    expect(result).toEqual({ kind: 'hint', key: 'input.pickPieceFirst' });
  });

  it('should_colour_cells_by_piece_number_when_presented', () => {
    // Arrange
    const presenter = new FitCellPresenter();

    // Act / Assert
    expect(presenter.present(undefined)).toEqual({ kind: 'empty' });
    expect(presenter.present('p3')).toEqual({ kind: 'fill', color: 'piece-3' });
    expect(fitPieceColor('p16')).toBe('piece-1');
  });
});
