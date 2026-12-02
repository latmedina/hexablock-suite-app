import type { IMergeable } from '../../capabilities';
import type { IHexBoard } from '../../board/IHexBoard';
import type { HexCoord, HexDirection } from '../../geometry/HexCoord';
import { HexGeometry } from '../../geometry/HexGeometry';

const INDEX: Record<HexDirection, number> = { E: 0, NE: 1, NW: 2, W: 3, SW: 4, SE: 5 };

export interface SlideResult<T> {
  readonly board: IHexBoard<T>;
  /** One entry per merge, holding the new (doubled) cell. */
  readonly merged: readonly T[];
  readonly moved: boolean;
}

/**
 * Slide-and-merge on any hex board, for any cell type that can merge.
 *
 * Bounded generic: `T extends IMergeable<T>` because this strategy needs exactly two abilities
 * from the cell — compare with a neighbour and merge with it — and nothing else. Color,
 * PieceId and ColorStack are never forced to implement it.
 *
 * Lines are walked from the far edge (in the slide direction) backwards, and each cell
 * merges at most once per move, as in 2048.
 */
export class SlideMerge<T extends IMergeable<T>> {
  slide(board: IHexBoard<T>, direction: HexDirection): SlideResult<T> {
    const back = (INDEX[direction] + 3) % 6;
    const starts = [...board.shape.coords()].filter(c => !board.shape.contains(HexGeometry.neighbor(c, back)));

    let next = board;
    const merged: T[] = [];
    let moved = false;

    for (const start of starts) {
      const line: HexCoord[] = [start, ...board.ray(start, direction)];
      const front = [...line].reverse(); // far edge first
      const packed: { cell: T; fresh: boolean }[] = [];

      for (const coord of front) {
        const cell = board.get(coord);
        if (cell === undefined) continue;
        const last = packed[packed.length - 1];
        if (last !== undefined && !last.fresh && last.cell.canMergeWith(cell)) {
          const result = last.cell.mergeWith(cell);
          packed[packed.length - 1] = { cell: result, fresh: true };
          merged.push(result);
        } else {
          packed.push({ cell, fresh: false });
        }
      }

      front.forEach((coord, i) => {
        const target = packed[i]?.cell;
        if (board.get(coord) !== target) moved = true;
        next = next.with(coord, target);
      });
    }

    return { board: next, merged, moved };
  }
}
