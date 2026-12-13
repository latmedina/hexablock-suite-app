import type { HexCoord } from '../../domain/geometry/HexCoord';
import { HexGeometry } from '../../domain/geometry/HexGeometry';
import type { LinesState } from '../../domain/variants/hexa-lines/HexaLinesTypes';
import { LinesCellPresenter } from '../presenters/LinesCellPresenter';
import {
  IGNORE,
  miniBoard,
  type ControlsView,
  type IInputAdapter,
  type InputResult,
  type PlacementPreview,
  type PlayerIntent,
} from './InputAdapter';

/** Hexa Lines: drag or pick a tray piece, preview placement, then drop or press the anchor cell. */
export class LinesInputAdapter implements IInputAdapter {
  private readonly cells = new LinesCellPresenter();

  controls(state: unknown, selected: number | null): ControlsView {
    const { tray } = state as LinesState;
    return {
      kind: 'tray',
      selected,
      items: tray.map(piece =>
        piece === null
          ? null
          : miniBoard(piece.cells.map(coord => ({ coord, visual: this.cells.present(piece.color) }))),
      ),
    };
  }

  preview(state: unknown, selected: number | null, anchor: HexCoord): PlacementPreview | null {
    const { board, tray } = state as LinesState;
    if (selected === null) return null;
    const piece = tray[selected];
    if (piece == null) return null;

    const absolute = piece.cells.map(offset => HexGeometry.add(anchor, offset));
    const inside = absolute.filter(coord => board.shape.contains(coord));
    const valid = absolute.every(coord => board.shape.contains(coord) && board.isEmpty(coord));
    return {
      cells: inside,
      valid,
      visual: this.cells.present(piece.color),
    };
  }

  interpret(state: unknown, selected: number | null, intent: PlayerIntent): InputResult {
    const { tray } = state as LinesState;
    if (intent.type === 'selectItem') {
      if (tray[intent.index] == null) return IGNORE;
      return { kind: 'select', selected: selected === intent.index ? null : intent.index };
    }
    if (intent.type === 'dropItem') {
      const pieceIndex = intent.index ?? selected;
      if (pieceIndex === null || tray[pieceIndex] == null) return IGNORE;
      return { kind: 'move', move: { pieceIndex, anchor: intent.coord } };
    }
    if (intent.type === 'pressCell') {
      if (selected === null || tray[selected] == null) return { kind: 'hint', key: 'input.pickPieceFirst' };
      return { kind: 'move', move: { pieceIndex: selected, anchor: intent.coord } };
    }
    return IGNORE;
  }
}
