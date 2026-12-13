import {
  SortCellPresenter,
  toBoardViewModel,
} from '../../../src/adapters/presenters';
import {
  createColorStack,
  HexaSortRules,
} from '../../../src/domain/variants/hexa-sort';

describe('SortCellPresenter', () => {
  it('should_present_stack_layers_and_top_run_length_label_when_sort_board_has_stacks', () => {
    // Arrange
    const state = new HexaSortRules({ seed: 1 }).initialState();
    const stack = createColorStack(['blue', 'red', 'red', 'red']);
    const board = state.board.with({ q: 0, r: 0 }, stack);

    // Act
    const view = toBoardViewModel(board, new SortCellPresenter());

    // Assert
    expect(view.cells).toHaveLength(19);
    expect(
      view.cells.find((c) => c.coord.q === 0 && c.coord.r === 0)?.visual,
    ).toEqual({
      kind: 'stack',
      layers: ['blue', 'red', 'red', 'red'],
      label: '3',
    });
    expect(view.cells.filter((c) => c.visual.kind === 'empty')).toHaveLength(18);
  });

  it('should_return_empty_visual_when_cell_is_undefined_or_empty_stack', () => {
    // Arrange
    const presenter = new SortCellPresenter();

    // Act
    const missing = presenter.present(undefined);
    const empty = presenter.present([]);

    // Assert
    expect(missing).toEqual({ kind: 'empty' });
    expect(empty).toEqual({ kind: 'empty' });
  });
});
