import type { HexCoord } from '../../domain/geometry/HexCoord';
import type { HexaSortState } from '../../domain/variants/hexa-sort/HexaSortTypes';
import { SortCellPresenter } from '../presenters/SortCellPresenter';
import {
  IGNORE,
  miniBoard,
  type ControlsView,
  type IInputAdapter,
  type InputResult,
  type PlacementPreview,
  type PlayerIntent,
} from './InputAdapter';

/** Hexa Sort: drag the offered stack or press an empty board cell to place it. */
export class SortInputAdapter implements IInputAdapter {
  private readonly cells = new SortCellPresenter();

  controls(state: unknown): ControlsView {
    const { offered } = state as HexaSortState;
    return {
      kind: 'offer',
      item: miniBoard([{ coord: { q: 0, r: 0 }, visual: this.cells.present(offered) }]),
      rulesKey: 'rules.hexa-sort',
    };
  }

  preview(state: unknown, _selected: number | null, anchor: HexCoord): PlacementPreview | null {
    const { board, offered } = state as HexaSortState;
    if (!board.shape.contains(anchor)) {
      return { cells: [], valid: false };
    }
    return {
      cells: [anchor],
      valid: board.isEmpty(anchor),
      visual: this.cells.present(offered),
    };
  }

  interpret(_state: unknown, _selected: number | null, intent: PlayerIntent): InputResult {
    if (intent.type === 'pressCell' || intent.type === 'dropItem') {
      return { kind: 'move', move: { at: intent.coord } };
    }
    return IGNORE;
  }
}
