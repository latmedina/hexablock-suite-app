import type { Color } from '../../domain/variants/hexa-lines/HexaLinesTypes';
import type { CellVisual, ICellPresenter } from './CellVisual';

/** Hexa Lines: a filled cell shows its colour; the theme maps the key to a real colour. */
export class LinesCellPresenter implements ICellPresenter<Color> {
  present(cell: Color | undefined): CellVisual {
    return cell === undefined ? { kind: 'empty' } : { kind: 'fill', color: cell };
  }
}
