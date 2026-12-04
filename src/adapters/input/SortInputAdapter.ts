import type { HexaSortState } from '../../domain/variants/hexa-sort/HexaSortTypes';
import { SortCellPresenter } from '../presenters/SortCellPresenter';
import { IGNORE, miniBoard, type ControlsView, type IInputAdapter, type InputResult, type PlayerIntent } from './InputAdapter';

/** Hexa Sort: the offered stack is shown under the board; pressing an empty cell places it. */
export class SortInputAdapter implements IInputAdapter {
  private readonly cells = new SortCellPresenter();

  controls(state: unknown): ControlsView {
    const { offered } = state as HexaSortState;
    return { kind: 'offer', item: miniBoard([{ coord: { q: 0, r: 0 }, visual: this.cells.present(offered) }]) };
  }

  interpret(_state: unknown, _selected: number | null, intent: PlayerIntent): InputResult {
    return intent.type === 'pressCell' ? { kind: 'move', move: { at: intent.coord } } : IGNORE;
  }
}
