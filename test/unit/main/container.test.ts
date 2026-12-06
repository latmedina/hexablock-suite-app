import type { ILogger } from '../../../src/application/ports';
import { createContainer } from '../../../src/main/container';

const quietLogger = (): ILogger & { lines: string[] } => {
  const lines: string[] = [];
  return { lines, info: m => void lines.push(m), error: m => void lines.push(m) };
};
const app = (logger = quietLogger()) => ({ logger, c: createContainer({ clock: { now: () => 42 }, logger }) });

describe('composition root with the real games', () => {
  it('should_register_the_four_games_when_container_is_created', () => {
    // Arrange / Act
    const { c } = app();

    // Assert
    expect(c.catalog.ids()).toEqual(['hexa-lines', 'hexa-merge', 'hexa-sort', 'hexa-fit']);
  });

  it('should_play_a_hexa_lines_turn_and_draw_61_cells_when_started_through_the_container', async () => {
    // Arrange
    const { c } = app();
    const game = await c.startGame.execute({ gameId: 'hexa-lines', seed: 7 });
    const tray = (game.state as { tray: ({ cells: unknown[] } | null)[] }).tray;
    const pieceIndex = tray.findIndex(p => p !== null);

    // Act
    const out = await c.applyMove.execute({ sessionId: game.sessionId, move: { pieceIndex, anchor: { q: -2, r: 0 } } });
    const view = c.presenters.view(out.snapshot);

    // Assert
    expect(out.ok).toBe(true);
    expect(view.cells).toHaveLength(61);
    expect(view.cells.some(cell => cell.visual.kind === 'fill')).toBe(true);
    expect(game.supportsUndo).toBe(false);
  });

  it('should_slide_hexa_merge_and_offer_one_undo_when_started_through_the_container', async () => {
    // Arrange
    const { c } = app();
    const game = await c.startGame.execute({ gameId: 'hexa-merge', seed: 7 });
    let played = false;

    // Act
    for (const direction of ['E', 'W', 'NE', 'SW', 'NW', 'SE']) {
      const out = await c.applyMove.execute({ sessionId: game.sessionId, move: { direction } });
      if (out.ok) {
        played = true;
        break;
      }
    }
    const undone = await c.undoMove.execute({ sessionId: game.sessionId });

    // Assert
    expect(played).toBe(true);
    expect(undone.canUndo).toBe(false);
    expect(c.presenters.view(undone).cells).toHaveLength(19);
  });

  it('should_place_a_hexa_sort_stack_and_draw_it_when_started_through_the_container', async () => {
    // Arrange
    const { c } = app();
    const game = await c.startGame.execute({ gameId: 'hexa-sort', seed: 7 });
    const empty = c.presenters.view(game).cells.find(cell => cell.visual.kind === 'empty');
    if (empty === undefined) throw new Error('the Sort board should start with empty cells');

    // Act
    const out = await c.applyMove.execute({ sessionId: game.sessionId, move: { at: empty.coord } });
    const view = c.presenters.view(out.snapshot);

    // Assert
    expect(out.ok).toBe(true);
    expect(view.cells.some(cell => cell.visual.kind === 'stack')).toBe(true);
    expect(game.supportsUndo).toBe(false);
  });

  it('should_trace_and_time_every_use_case_when_aspects_are_composed', async () => {
    // Arrange
    const { c, logger } = app();

    // Act
    await c.startGame.execute({ gameId: 'hexa-merge', seed: 1 });

    // Assert
    expect(logger.lines).toEqual(['→ StartGame', '← StartGame']);
    expect(c.metrics.summary().StartGame?.calls).toBe(1);
  });
});
