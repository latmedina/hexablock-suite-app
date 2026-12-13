import type { Tile } from '../../domain/variants/hexa-merge/Tile';
import type { CellVisual, ICellPresenter } from './CellVisual';

/** Hexa Merge: colour by value ('tile-2' … 'tile-2048') and the number as label. */
export class MergeCellPresenter implements ICellPresenter<Tile> {
  present(cell: Tile | undefined): CellVisual {
    return cell === undefined ? { kind: 'empty' } : { kind: 'fill', color: `tile-${cell.value}`, label: String(cell.value) };
  }
}
