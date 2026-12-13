import { HexagonShape, HexBoard, type IHexBoard } from '../../../src/domain/board';
import { Tile } from '../../../src/domain/variants/hexa-merge';

const put = (cells: readonly [number, number, number][]): IHexBoard<Tile> =>
  cells.reduce<IHexBoard<Tile>>(
    (board, [q, r, value]) => board.with({ q, r }, new Tile(value)),
    new HexBoard<Tile>(new HexagonShape(2)),
  );

/**
 * Layer 3 — Object Mother for Hexa Merge boards and tile configurations.
 * Static factories returning fresh immutable boards on every call.
 */
export class HexaMergeMother {
  static threeTilesEastRow(): IHexBoard<Tile> {
    return put([[-2, 0, 2], [-1, 0, 2], [0, 0, 4]]);
  }

  static fourEqualTilesRow(): IHexBoard<Tile> {
    return put([[-1, 0, 2], [0, 0, 2], [1, 0, 2], [2, 0, 2]]);
  }

  static singleCenterTile(value = 8): IHexBoard<Tile> {
    return put([[0, 0, value]]);
  }

  static singleEastEdgeTile(): IHexBoard<Tile> {
    return put([[2, 0, 2]]);
  }

  static pairReadyToMerge(): IHexBoard<Tile> {
    return put([[-1, 0, 2], [0, 0, 2]]);
  }

  static fullBoardWithNoMatchingNeighbours(): IHexBoard<Tile> {
    let board: IHexBoard<Tile> = new HexBoard<Tile>(new HexagonShape(2));
    for (const c of board.shape.coords()) {
      board = board.with(c, new Tile([2, 4, 8][(((c.q - c.r) % 3) + 3) % 3]!));
    }
    return board;
  }
}
