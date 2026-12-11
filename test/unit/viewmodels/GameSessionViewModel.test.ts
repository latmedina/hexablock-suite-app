import type { GameScreenView } from '../../../src/adapters/viewmodels/GameSessionViewModel';
import type { ILogger } from '../../../src/application/ports';
import { createContainer } from '../../../src/main/container';

const quiet: ILogger = { info: () => undefined, error: () => undefined };
const session = () => createContainer({ clock: { now: () => 42 }, logger: quiet }).createGameSession();
const current = (vm: { view: GameScreenView | null }): GameScreenView => {
  if (vm.view === null) throw new Error('the session should be started');
  return vm.view;
};
const emptyCells = (view: GameScreenView) => view.board.cells.filter(cell => cell.visual.kind === 'empty');

describe('GameSessionViewModel (UI-04)', () => {
  it('should_have_no_view_when_the_game_is_not_started', () => {
    // Arrange / Act
    const vm = session();

    // Assert
    expect(vm.view).toBeNull();
  });

  it('should_publish_board_controls_and_score_when_a_game_starts', async () => {
    // Arrange
    const vm = session();
    const seen: GameScreenView[] = [];
    vm.subscribe(view => seen.push(view));

    // Act
    await vm.start({ gameId: 'hexa-lines', seed: 7 });

    // Assert
    const view = current(vm);
    expect(seen).toHaveLength(1);
    expect(view.board.cells).toHaveLength(61);
    expect(view.controls.kind).toBe('tray');
    expect(view.score).toBe(0);
    expect(view.outcome).toBe('playing');
    expect(view.supportsUndo).toBe(false);
  });

  it('should_hint_then_place_a_piece_and_clear_the_selection_when_lines_is_played', async () => {
    // Arrange
    const vm = session();
    await vm.start({ gameId: 'hexa-lines', seed: 7 });
    const center = { q: 0, r: 0 };

    // Act
    await vm.dispatch({ type: 'pressCell', coord: center });
    const hinted = current(vm).hintKey;
    await vm.dispatch({ type: 'selectItem', index: 0 });
    const selected = current(vm).controls;
    await vm.dispatch({ type: 'pressCell', coord: center });

    // Assert
    const view = current(vm);
    expect(hinted).toBe('input.pickPieceFirst');
    expect(selected.kind === 'tray' && selected.selected).toBe(0);
    expect(view.score).toBeGreaterThan(0);
    expect(view.lastPoints).toBe(view.score);
    expect(view.hintKey).toBeNull();
    expect(view.controls.kind === 'tray' && view.controls.selected).toBeNull();
    expect(view.lastEvents).toContainEqual('MoveApplied');
  });

  it('should_show_the_rule_reason_when_a_move_is_rejected', async () => {
    // Arrange
    const vm = session();
    await vm.start({ gameId: 'hexa-lines', seed: 7 });
    await vm.dispatch({ type: 'selectItem', index: 0 });

    // Act
    await vm.dispatch({ type: 'pressCell', coord: { q: 9, r: 9 } });

    // Assert
    const view = current(vm);
    expect(view.hintKey).not.toBeNull();
    expect(view.score).toBe(0);
    expect(view.controls.kind === 'tray' && view.controls.selected).toBe(0);
  });

  it('should_slide_merge_and_undo_once_when_the_buttons_are_used', async () => {
    // Arrange
    const vm = session();
    await vm.start({ gameId: 'hexa-merge', seed: 7 });

    // Act
    for (const direction of ['E', 'W', 'NE', 'SW', 'NW', 'SE'] as const) {
      await vm.dispatch({ type: 'direction', direction });
      if (current(vm).canUndo) break;
    }
    const afterMove = current(vm);
    await vm.undo();

    // Assert
    expect(afterMove.canUndo).toBe(true);
    expect(current(vm).canUndo).toBe(false);
    expect(current(vm).lastEvents).toEqual(['MoveUndone']);
    expect(current(vm).controls).toEqual({ kind: 'directions', directions: ['NW', 'NE', 'W', 'E', 'SW', 'SE'] });
  });

  it('should_place_the_offered_stack_when_an_empty_sort_cell_is_pressed', async () => {
    // Arrange
    const vm = session();
    await vm.start({ gameId: 'hexa-sort', seed: 7 });
    const before = emptyCells(current(vm));
    const target = before[0];
    if (target === undefined) throw new Error('Sort should start with empty cells');

    // Act
    await vm.dispatch({ type: 'pressCell', coord: target.coord });

    // Assert
    expect(current(vm).controls.kind).toBe('offer');
    expect(emptyCells(current(vm)).length).toBeLessThan(before.length);
  });

  it('should_start_a_clean_game_when_restart_is_called', async () => {
    // Arrange
    const vm = session();
    await vm.start({ gameId: 'hexa-lines', seed: 7 });
    await vm.dispatch({ type: 'selectItem', index: 0 });
    await vm.dispatch({ type: 'pressCell', coord: { q: 0, r: 0 } });

    // Act
    await vm.restart();

    // Assert
    expect(current(vm).score).toBe(0);
    expect(current(vm).lastEvents).toEqual([]);
  });

  it('should_stop_notifying_when_the_listener_unsubscribes', async () => {
    // Arrange
    const vm = session();
    let calls = 0;
    const unsubscribe = vm.subscribe(() => void calls++);
    await vm.start({ gameId: 'hexa-merge', seed: 1 });

    // Act
    unsubscribe();
    await vm.restart();

    // Assert
    expect(calls).toBe(1);
  });
});

describe('GameSessionViewModel with Hexa Fit levels', () => {
  it('should_keep_the_piece_selected_after_rotating_and_finish_the_level_when_it_is_covered', async () => {
    // Arrange
    const c = createContainer({ clock: { now: () => 0 }, logger: quiet });
    const level = await c.levels.get('hexa-fit', 'fit-01');
    if (level === undefined) throw new Error('fit-01 should be bundled');
    const vm = c.createGameSession();
    await vm.start({ gameId: 'hexa-fit', level });

    // Act
    await vm.dispatch({ type: 'selectItem', index: 0 });
    await vm.dispatch({ type: 'rotate' });
    const afterRotate = current(vm).controls;
    await vm.dispatch({ type: 'rotate' });
    for (let turn = 0; turn < 4; turn++) await vm.dispatch({ type: 'rotate' });
    await vm.dispatch({ type: 'selectItem', index: 0 });
    for (const step of (level.spec as { solution: { pieceId: string; anchor: { q: number; r: number } }[] }).solution) {
      const index = Number(step.pieceId.slice(1)) - 1;
      await vm.dispatch({ type: 'selectItem', index });
      await vm.dispatch({ type: 'pressCell', coord: step.anchor });
    }

    // Assert
    expect(afterRotate.kind === 'tray' && afterRotate.selected).toBe(0);
    expect(current(vm).outcome).toBe('victory');
    expect(current(vm).supportsRedo).toBe(true);
  });
});

describe('GameSessionViewModel progress and sound hooks', () => {
  it('should_save_the_won_level_and_send_the_move_events_when_a_fit_level_is_finished', async () => {
    // Arrange
    const c = createContainer({ clock: { now: () => 0 }, logger: quiet });
    const level = await c.levels.get('hexa-fit', 'fit-01');
    if (level === undefined) throw new Error('fit-01 should be bundled');
    const heard: string[] = [];
    const vm = c.createGameSession(events => heard.push(...events.map(event => event.type)));
    await vm.start({ gameId: 'hexa-fit', level });

    // Act
    for (const step of (level.spec as { solution: { pieceId: string; anchor: { q: number; r: number } }[] }).solution) {
      await vm.dispatch({ type: 'selectItem', index: Number(step.pieceId.slice(1)) - 1 });
      await vm.dispatch({ type: 'pressCell', coord: step.anchor });
    }
    const progress = await c.getProgress.execute({ gameId: 'hexa-fit', levelIds: ['fit-01', 'fit-02'] });

    // Assert
    expect(current(vm).outcome).toBe('victory');
    expect(heard).toContain('Victory');
    expect(progress.levels.at(0)?.completed).toBe(true);
    expect(progress.levels.at(1)?.unlocked).toBe(true);
  });

  it('should_keep_the_endless_score_as_record_when_the_screen_is_left_mid_game', async () => {
    // Arrange
    const c = createContainer({ clock: { now: () => 42 }, logger: quiet });
    const vm = c.createGameSession();
    await vm.start({ gameId: 'hexa-lines', seed: 7 });
    await vm.dispatch({ type: 'selectItem', index: 0 });
    await vm.dispatch({ type: 'pressCell', coord: { q: 0, r: 0 } });

    // Act
    await vm.leave();
    const progress = await c.getProgress.execute({ gameId: 'hexa-lines', levelIds: [] });

    // Assert
    expect(progress.highScore).toBe(current(vm).score);
  });
});
