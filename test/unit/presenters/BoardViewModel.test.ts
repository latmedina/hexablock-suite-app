import { CustomShape, HexagonShape, HexBoard } from '../../../src/domain/board';
import { toBoardViewModel, type CellVisual, type ICellPresenter } from '../../../src/adapters/presenters';

type Stack = readonly string[];

class StackPresenter implements ICellPresenter<Stack> {
  present(cell: Stack | undefined): CellVisual {
    return cell === undefined ? { kind: 'empty' } : { kind: 'stack', layers: cell, label: String(cell.length) };
  }
}

class NumberPresenter implements ICellPresenter<number> {
  present(cell: number | undefined): CellVisual {
    return cell === undefined ? { kind: 'empty' } : { kind: 'fill', color: `tile-${cell}`, label: String(cell) };
  }
}

describe('toBoardViewModel', () => {
  it('should_describe_every_shape_cell_when_board_is_radius_two', () => {
    // Arrange
    const board = new HexBoard<number>(new HexagonShape(2)).with({ q: 0, r: 0 }, 8);

    // Act
    const view = toBoardViewModel(board, new NumberPresenter());

    // Assert
    expect(view.cells).toHaveLength(19);
    expect(view.cells.find(c => c.coord.q === 0 && c.coord.r === 0)?.visual).toEqual({ kind: 'fill', color: 'tile-8', label: '8' });
    expect(view.cells.filter(c => c.visual.kind === 'empty')).toHaveLength(18);
  });

  it('should_pass_layers_bottom_to_top_when_cell_holds_a_stack', () => {
    // Arrange
    const board = new HexBoard<Stack>(new HexagonShape(1)).with({ q: 1, r: 0 }, ['red', 'red', 'blue']);

    // Act
    const view = toBoardViewModel(board, new StackPresenter());

    // Assert
    expect(view.cells.find(c => c.coord.q === 1 && c.coord.r === 0)?.visual).toEqual({ kind: 'stack', layers: ['red', 'red', 'blue'], label: '3' });
  });

  it('should_only_describe_figure_cells_when_shape_is_irregular', () => {
    // Arrange
    const figure = new CustomShape([{ q: 0, r: 0 }, { q: 1, r: 0 }, { q: 1, r: -1 }]);
    const board = new HexBoard<number>(figure);

    // Act
    const view = toBoardViewModel(board, new NumberPresenter());

    // Assert
    expect(view.cells).toHaveLength(3);
  });
});
