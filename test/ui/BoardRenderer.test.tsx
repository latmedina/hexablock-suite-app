import { fireEvent, render, screen } from '@testing-library/react-native';
import { BoardRenderer } from '../../src/ui/components/board';
import { irregularViewModel, radius2ViewModel, radius4ViewModel } from '../doubles/BoardViewModelFixtures';
import { svgLabel } from '../doubles/svgLabel';

const CELL = /^hex-cell-/;

describe('BoardRenderer', () => {
  it('should_draw_19_cells_when_the_board_is_a_hexagon_of_radius_2', async () => {
    // Arrange
    const viewModel = radius2ViewModel();

    // Act
    await render(<BoardRenderer viewModel={viewModel} onCellPress={jest.fn()} />);

    // Assert
    expect(screen.getAllByTestId(CELL)).toHaveLength(19);
  });

  it('should_draw_61_cells_when_the_board_is_a_hexagon_of_radius_4', async () => {
    // Arrange
    const viewModel = radius4ViewModel();

    // Act
    await render(<BoardRenderer viewModel={viewModel} onCellPress={jest.fn()} />);

    // Assert
    expect(screen.getAllByTestId(CELL)).toHaveLength(61);
  });

  it('should_draw_only_the_figure_cells_when_the_board_is_irregular', async () => {
    // Arrange
    const viewModel = irregularViewModel();

    // Act
    await render(<BoardRenderer viewModel={viewModel} onCellPress={jest.fn()} />);

    // Assert
    expect(screen.getAllByTestId(CELL)).toHaveLength(7);
    expect(screen.getByTestId('hex-cell--1,3')).toBeTruthy();
    expect(screen.queryByTestId('hex-cell-1,1')).toBeNull();
  });

  it('should_emit_the_cell_coord_when_a_cell_is_pressed', async () => {
    // Arrange
    const onCellPress = jest.fn();
    await render(<BoardRenderer viewModel={radius2ViewModel()} onCellPress={onCellPress} />);

    // Act
    await fireEvent.press(screen.getByTestId('hex-cell-1,-1'));

    // Assert
    expect(onCellPress).toHaveBeenCalledTimes(1);
    expect(onCellPress).toHaveBeenCalledWith({ q: 1, r: -1 });
  });

  it('should_emit_the_figure_coord_when_a_cell_of_an_irregular_board_is_pressed', async () => {
    // Arrange
    const onCellPress = jest.fn();
    await render(<BoardRenderer viewModel={irregularViewModel()} onCellPress={onCellPress} />);

    // Act
    await fireEvent.press(screen.getByTestId('hex-cell--1,3'));

    // Assert
    expect(onCellPress).toHaveBeenCalledWith({ q: -1, r: 3 });
  });

  it('should_show_the_label_when_a_fill_cell_has_one', async () => {
    // Arrange
    const viewModel = radius2ViewModel();

    // Act
    await render(<BoardRenderer viewModel={viewModel} onCellPress={jest.fn()} />);

    // Assert
    expect(svgLabel(screen.getByTestId('hex-label-0,0'))).toBe('8');
  });

  it('should_draw_one_layer_per_colour_and_the_label_when_the_cell_is_a_stack', async () => {
    // Arrange
    const viewModel = radius2ViewModel();

    // Act
    await render(<BoardRenderer viewModel={viewModel} onCellPress={jest.fn()} />);

    // Assert
    expect(screen.getAllByTestId(/^hex-layer-1,-1-/)).toHaveLength(3);
    expect(svgLabel(screen.getByTestId('hex-label-1,-1'))).toBe('3');
  });
});
