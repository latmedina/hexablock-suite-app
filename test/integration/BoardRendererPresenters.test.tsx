import { fireEvent, render, screen } from '@testing-library/react-native';
import { LinesCellPresenter, toBoardViewModel } from '../../src/adapters/presenters';
import { MergeCellPresenter } from '../../src/adapters/presenters/MergeCellPresenter';
import { HexBoard, HexagonShape } from '../../src/domain/board';
import { Tile } from '../../src/domain/variants/hexa-merge/Tile';
import { BoardRenderer } from '../../src/ui/components/board';
import { svgLabel } from '../doubles/svgLabel';

describe('BoardRenderer with real variant presenters', () => {
  it('should_draw_a_lines_board_and_emit_its_coord_when_the_presenter_is_lines', async () => {
    // Arrange
    const board = new HexBoard<string>(new HexagonShape(4)).with({ q: 2, r: -1 }, 'blue');
    const viewModel = toBoardViewModel(board, new LinesCellPresenter());
    const onCellPress = jest.fn();
    await render(<BoardRenderer viewModel={viewModel} onCellPress={onCellPress} />);

    // Act
    await fireEvent.press(screen.getByTestId('hex-cell-2,-1'));

    // Assert
    expect(screen.getAllByTestId(/^hex-cell-/)).toHaveLength(61);
    expect(onCellPress).toHaveBeenCalledWith({ q: 2, r: -1 });
  });

  it('should_draw_the_tile_number_with_the_same_renderer_when_the_presenter_is_merge', async () => {
    // Arrange
    const board = new HexBoard<Tile>(new HexagonShape(2)).with({ q: 0, r: 0 }, new Tile(2048));
    const viewModel = toBoardViewModel(board, new MergeCellPresenter());

    // Act
    await render(<BoardRenderer viewModel={viewModel} onCellPress={jest.fn()} />);

    // Assert
    expect(screen.getAllByTestId(/^hex-cell-/)).toHaveLength(19);
    expect(svgLabel(screen.getByTestId('hex-label-0,0'))).toBe('2048');
  });
});
