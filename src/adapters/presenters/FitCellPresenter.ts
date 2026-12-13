import type { PieceId } from '../../domain/variants/hexa-fit/HexaFitTypes';
import type { CellVisual, ICellPresenter } from './CellVisual';

/** Theme tokens `piece-1` … `piece-15` (boardTheme); ids are `p1`, `p2`, … in every level. */
const PIECE_TOKENS = 15;

/** Colour token of a Hexa Fit piece, shared by the board cells and the tray. */
export const fitPieceColor = (id: PieceId): string => {
  const n = Number.parseInt(id.replace(/\D/g, ''), 10);
  return `piece-${Number.isNaN(n) ? 1 : ((n - 1) % PIECE_TOKENS) + 1}`;
};

/** Hexa Fit: an empty figure cell, or the colour of the piece covering it. */
export class FitCellPresenter implements ICellPresenter<PieceId> {
  present(cell: PieceId | undefined): CellVisual {
    return cell === undefined ? { kind: 'empty' } : { kind: 'fill', color: fitPieceColor(cell) };
  }
}
