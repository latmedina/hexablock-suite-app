import { toBoardViewModel } from '../../../src/adapters/presenters/CellVisual';
import { MergeCellPresenter } from '../../../src/adapters/presenters/MergeCellPresenter';
import { HexaMergeRules, Tile } from '../../../src/domain/variants/hexa-merge';

describe('MergeCellPresenter', () => {
  it('should_show_value_as_label_and_colour_key_when_a_merge_board_is_presented', () => {
    // Arrange
    const state = new HexaMergeRules(1).initialState();
    const board = state.board.with({ q: 0, r: 0 }, new Tile(2048));

    // Act
    const view = toBoardViewModel(board, new MergeCellPresenter());

    // Assert
    expect(view.cells).toHaveLength(19);
    expect(view.cells.find(c => c.coord.q === 0 && c.coord.r === 0)?.visual).toEqual({ kind: 'fill', color: 'tile-2048', label: '2048' });
  });
});
