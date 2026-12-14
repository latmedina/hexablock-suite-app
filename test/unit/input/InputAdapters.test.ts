import { LinesInputAdapter } from '../../../src/adapters/input/LinesInputAdapter';
import { MERGE_DIRECTIONS, MergeInputAdapter } from '../../../src/adapters/input/MergeInputAdapter';
import { SortInputAdapter } from '../../../src/adapters/input/SortInputAdapter';
import { InputAdapterRegistry } from '../../../src/adapters/input/InputAdapter';

const piece = { shapeId: 'domino', cells: [{ q: 0, r: 0 }, { q: 1, r: 0 }], color: 'red' };
const linesState = { tray: [piece, null, piece] };

describe('LinesInputAdapter', () => {
  const adapter = new LinesInputAdapter();

  it('should_show_the_tray_with_empty_slots_when_a_piece_was_used', () => {
    // Arrange / Act
    const controls = adapter.controls(linesState, 2);

    // Assert
    const red = { kind: 'fill', color: 'red' };
    if (controls.kind !== 'tray') throw new Error('Lines shows a tray');
    expect(controls.selected).toBe(2);
    expect(controls.items[1]).toBeNull();
    expect(controls.items[0]?.cells).toEqual([{ coord: { q: 0, r: 0 }, visual: red }, { coord: { q: 1, r: 0 }, visual: red }]);
    expect([...(controls.items[2]?.shape.coords() ?? [])]).toHaveLength(2);
  });

  it('should_select_and_then_unselect_a_piece_when_it_is_pressed_twice', () => {
    // Arrange / Act
    const first = adapter.interpret(linesState, null, { type: 'selectItem', index: 0 });
    const second = adapter.interpret(linesState, 0, { type: 'selectItem', index: 0 });

    // Assert
    expect(first).toEqual({ kind: 'select', selected: 0 });
    expect(second).toEqual({ kind: 'select', selected: null });
  });

  it('should_ignore_an_empty_slot_when_it_is_pressed', () => {
    // Arrange / Act
    const result = adapter.interpret(linesState, null, { type: 'selectItem', index: 1 });

    // Assert
    expect(result).toEqual({ kind: 'ignore' });
  });

  it('should_ask_for_a_piece_first_when_a_cell_is_pressed_without_selection', () => {
    // Arrange / Act
    const result = adapter.interpret(linesState, null, { type: 'pressCell', coord: { q: 0, r: 0 } });

    // Assert
    expect(result).toEqual({ kind: 'hint', key: 'input.pickPieceFirst' });
  });

  it('should_build_a_lines_move_when_a_cell_is_pressed_with_a_piece_selected', () => {
    // Arrange / Act
    const result = adapter.interpret(linesState, 2, { type: 'pressCell', coord: { q: -1, r: 1 } });

    // Assert
    expect(result).toEqual({ kind: 'move', move: { pieceIndex: 2, anchor: { q: -1, r: 1 } } });
  });
});

describe('MergeInputAdapter', () => {
  const adapter = new MergeInputAdapter();

  it('should_offer_the_six_directions_when_controls_are_requested', () => {
    // Arrange / Act
    const controls = adapter.controls();

    // Assert
    expect(controls).toEqual({ kind: 'directions', directions: MERGE_DIRECTIONS });
    expect(MERGE_DIRECTIONS).toHaveLength(6);
  });

  it('should_build_a_slide_move_when_a_direction_is_chosen_and_ignore_cells', () => {
    // Arrange / Act
    const slide = adapter.interpret({}, null, { type: 'direction', direction: 'SW' });
    const cell = adapter.interpret({}, null, { type: 'pressCell', coord: { q: 0, r: 0 } });

    // Assert
    expect(slide).toEqual({ kind: 'move', move: { direction: 'SW' } });
    expect(cell).toEqual({ kind: 'ignore' });
  });
});

describe('SortInputAdapter', () => {
  const adapter = new SortInputAdapter();

  it('should_show_the_offered_stack_when_controls_are_requested', () => {
    // Arrange / Act
    const controls = adapter.controls({ offered: ['red', 'red', 'blue'] });

    // Assert
    if (controls.kind !== 'offer') throw new Error('Sort shows the offered stack');
    expect(controls.item.cells).toEqual([{ coord: { q: 0, r: 0 }, visual: { kind: 'stack', layers: ['red', 'red', 'blue'], label: '1' } }]);
    expect(controls.item.shape.contains({ q: 0, r: 0 })).toBe(true);
    expect(controls.rulesKey).toBe('rules.hexa-sort');
  });

  it('should_place_the_offered_stack_when_a_cell_is_pressed', () => {
    // Arrange / Act
    const result = adapter.interpret({ offered: [] }, null, { type: 'pressCell', coord: { q: 1, r: -1 } });

    // Assert
    expect(result).toEqual({ kind: 'move', move: { at: { q: 1, r: -1 } } });
  });
});

describe('InputAdapterRegistry', () => {
  it('should_throw_when_a_game_has_no_input_adapter', () => {
    // Arrange
    const registry = new InputAdapterRegistry().register('hexa-merge', new MergeInputAdapter());

    // Act / Assert
    expect(() => registry.get('hexa-fit')).toThrow();
  });
});
