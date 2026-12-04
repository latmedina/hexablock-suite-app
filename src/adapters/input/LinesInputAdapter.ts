import type { LinesState } from '../../domain/variants/hexa-lines/HexaLinesTypes';
import { LinesCellPresenter } from '../presenters/LinesCellPresenter';
import { IGNORE, miniBoard, type ControlsView, type IInputAdapter, type InputResult, type PlayerIntent } from './InputAdapter';

/** Hexa Lines: pick a tray piece, then press the board cell where its anchor goes. */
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

  interpret(state: unknown, selected: number | null, intent: PlayerIntent): InputResult {
    const { tray } = state as LinesState;
    if (intent.type === 'selectItem') {
      if (tray[intent.index] == null) return IGNORE;
      return { kind: 'select', selected: selected === intent.index ? null : intent.index };
    }
    if (intent.type === 'pressCell') {
      if (selected === null || tray[selected] == null) return { kind: 'hint', key: 'input.pickPieceFirst' };
      return { kind: 'move', move: { pieceIndex: selected, anchor: intent.coord } };
    }
    return IGNORE;
  }
}
