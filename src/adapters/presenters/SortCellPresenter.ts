import {
  topRunLength,
  type ColorStack,
} from '../../domain/variants/hexa-sort/ColorStack';
import type { CellVisual, ICellPresenter } from './CellVisual';

/**
 * Hexa Sort: an occupied cell shows its colour stack bottom-to-top
 * and a label with the size of the top colour run (docs/specs/render-contract-v1.md).
 */
export class SortCellPresenter implements ICellPresenter<ColorStack> {
  present(cell: ColorStack | undefined): CellVisual {
    if (cell === undefined || cell.length === 0) {
      return { kind: 'empty' };
    }
    return {
      kind: 'stack',
      layers: cell,
      label: String(topRunLength(cell)),
    };
  }
}
