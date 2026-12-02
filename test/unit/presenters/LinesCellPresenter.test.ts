import { LinesCellPresenter, toBoardViewModel } from '../../../src/adapters/presenters';
import { HexaLinesRules } from '../../../src/domain/variants/hexa-lines';

describe('LinesCellPresenter', () => {
  it('should_draw_61_cells_with_colour_fills_when_a_lines_board_is_presented', () => {
    // Arrange
    const state = new HexaLinesRules(1).initialState();
    const board = state.board.with({ q: 0, r: 0 }, 'blue');

    // Act
    const view = toBoardViewModel(board, new LinesCellPresenter());

    // Assert
    expect(view.cells).toHaveLength(61);
    expect(view.cells.find(c => c.coord.q === 0 && c.coord.r === 0)?.visual).toEqual({ kind: 'fill', color: 'blue' });
    expect(view.cells.filter(c => c.visual.kind === 'empty')).toHaveLength(60);
  });
});
