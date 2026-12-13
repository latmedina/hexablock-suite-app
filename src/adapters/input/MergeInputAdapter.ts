import type { HexDirection } from '../../domain/geometry/HexCoord';
import { IGNORE, type ControlsView, type IInputAdapter, type InputResult, type PlayerIntent } from './InputAdapter';

/** The six slide directions, in the order a 2-column pad shows them (top to bottom). */
export const MERGE_DIRECTIONS: readonly HexDirection[] = ['NW', 'NE', 'W', 'E', 'SW', 'SE'];

/** Hexa Merge: a swipe or a pad button slides the whole board; cells are not pressable. */
export class MergeInputAdapter implements IInputAdapter {
  controls(): ControlsView {
    return { kind: 'directions', directions: MERGE_DIRECTIONS };
  }

  interpret(_state: unknown, _selected: number | null, intent: PlayerIntent): InputResult {
    return intent.type === 'direction' ? { kind: 'move', move: { direction: intent.direction } } : IGNORE;
  }
}
