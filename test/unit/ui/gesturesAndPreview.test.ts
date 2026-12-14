import { computeBoardTransition } from '../../../src/adapters/viewmodels/BoardTransition';
import type { BoardViewModel } from '../../../src/adapters/presenters/CellVisual';
import { HexagonShape } from '../../../src/domain/board/HexagonShape';
import { createContainer } from '../../../src/main/container';
import {
  boardBounds,
  hexToPixel,
  hexToScreenPoint,
  pixelToHex,
  screenPointToHex,
  swipeToHexDirection,
} from '../../../src/ui/components/board/hexLayout';
import type { HexCoord, HexDirection } from '../../../src/domain/geometry/HexCoord';
import { toKey } from '../../../src/domain/geometry/HexCoord';

const quietLogger = { info: () => undefined, error: () => undefined };

describe('hexLayout drag/swipe geometry (#44)', () => {
  it('should_round_trip_pixel_to_hex_when_converting_axial_coordinates', () => {
    // Arrange
    const coords: readonly HexCoord[] = [
      { q: 0, r: 0 },
      { q: 2, r: -1 },
      { q: -3, r: 2 },
      { q: 1, r: 1 },
      { q: -1, r: -2 },
    ];
    const size = 32;

    // Act & Assert
    for (const coord of coords) {
      const center = hexToPixel(coord, size);
      expect(pixelToHex(center, size)).toEqual(coord);
      expect(pixelToHex({ x: center.x + 4, y: center.y - 3 }, size)).toEqual(coord);
    }
  });

  it('should_map_screen_point_to_center_hex_when_letterboxed_in_container', () => {
    // Arrange
    const coords: readonly HexCoord[] = [
      { q: 0, r: 0 },
      { q: 1, r: 0 },
      { q: -1, r: 0 },
      { q: 0, r: 1 },
      { q: 0, r: -1 },
    ];
    const size = 32;
    const bounds = boardBounds(coords, size);
    const container = { width: 400, height: 300 };

    // Act
    const hit = screenPointToHex({ x: 200, y: 150 }, container, bounds, size);

    // Assert
    expect(hit).toEqual({ q: 0, r: 0 });
  });

  it('should_map_swipe_vectors_to_all_six_hex_directions_when_exceeding_threshold', () => {
    // Arrange
    const cases: ReadonlyArray<readonly [number, number, HexDirection]> = [
      [50, 0, 'E'],
      [25, -45, 'NE'],
      [-25, -45, 'NW'],
      [-50, 0, 'W'],
      [-25, 45, 'SW'],
      [25, 45, 'SE'],
    ];

    // Act & Assert
    for (const [dx, dy, expected] of cases) {
      expect(swipeToHexDirection(dx, dy)).toBe(expected);
    }
  });

  it('should_return_null_when_swipe_distance_is_below_threshold', () => {
    // Arrange & Act
    const result = swipeToHexDirection(10, 8, 24);

    // Assert
    expect(result).toBeNull();
  });

  it('should_round_trip_hex_to_screen_point_and_back_when_letterboxed_in_container', () => {
    // Arrange
    const coords: readonly HexCoord[] = [
      { q: 0, r: 0 },
      { q: 1, r: -1 },
      { q: -1, r: 1 },
      { q: 0, r: 1 },
    ];
    const size = 32;
    const bounds = boardBounds(coords, size);
    const container = { width: 360, height: 280 };

    // Act & Assert
    for (const coord of coords) {
      const projected = hexToScreenPoint(coord, container, bounds, size);
      expect(projected).not.toBeNull();
      expect(screenPointToHex({ x: projected!.x, y: projected!.y }, container, bounds, size)).toEqual(coord);
    }
  });
});

describe('computeBoardTransition animation diffs (lines, unstacking, merges)', () => {
  const makeBoard = (cells: BoardViewModel['cells']): BoardViewModel => ({
    shape: new HexagonShape(2),
    cells,
  });

  it('should_emit_cleared_bursts_and_line_banner_when_line_is_cleared', () => {
    // Arrange
    const prev = makeBoard([
      { coord: { q: 0, r: 0 }, visual: { kind: 'fill', color: 'red' } },
      { coord: { q: 1, r: 0 }, visual: { kind: 'fill', color: 'blue' } },
    ]);
    const next = makeBoard([
      { coord: { q: 0, r: 0 }, visual: { kind: 'empty' } },
      { coord: { q: 1, r: 0 }, visual: { kind: 'empty' } },
    ]);

    // Act
    const fx = computeBoardTransition(1, prev, next, [{ type: 'LineCleared', lines: 2, cells: 2 }], 60);

    // Assert
    expect(fx).not.toBeNull();
    expect(fx?.bursts.filter(b => b.kind === 'cleared')).toHaveLength(2);
    expect(fx?.bannerKey).toBe('fx.comboLines');
    expect(fx?.bannerValue).toBe(2);
  });

  it('should_emit_flying_chip_transfers_when_stacks_unstack_and_merge_in_hexa_sort', () => {
    // Arrange
    const prev = makeBoard([
      { coord: { q: 0, r: 0 }, visual: { kind: 'stack', layers: ['red', 'red'], label: '2' } },
      { coord: { q: 1, r: 0 }, visual: { kind: 'stack', layers: ['red', 'red', 'red'], label: '3' } },
    ]);
    const next = makeBoard([
      { coord: { q: 0, r: 0 }, visual: { kind: 'empty' } },
      { coord: { q: 1, r: 0 }, visual: { kind: 'stack', layers: ['red', 'red', 'red', 'red', 'red'], label: '5' } },
    ]);

    // Act
    const fx = computeBoardTransition(2, prev, next, [{ type: 'StackMerged', color: 'red', size: 5 }], 0);

    // Assert
    expect(fx).not.toBeNull();
    expect(fx?.transfers).toHaveLength(1);
    expect(fx?.transfers[0]?.from).toEqual({ q: 0, r: 0 });
    expect(fx?.transfers[0]?.to).toEqual({ q: 1, r: 0 });
    expect(fx?.bannerKey).toBe('fx.stackMerged');
  });

  it('should_emit_merged_burst_and_tile_banner_when_tiles_merge_in_hexa_merge', () => {
    // Arrange
    const prev = makeBoard([
      { coord: { q: 0, r: 0 }, visual: { kind: 'fill', color: 'tile-4', label: '4' } },
      { coord: { q: 1, r: 0 }, visual: { kind: 'fill', color: 'tile-4', label: '4' } },
    ]);
    const next = makeBoard([
      { coord: { q: 0, r: 0 }, visual: { kind: 'empty' } },
      { coord: { q: 1, r: 0 }, visual: { kind: 'fill', color: 'tile-8', label: '8' } },
    ]);

    // Act
    const fx = computeBoardTransition(3, prev, next, [{ type: 'TileMerged', value: 8 }], 8);

    // Assert
    expect(fx).not.toBeNull();
    expect(fx?.bursts.some(b => b.kind === 'merged' && toKey(b.coord) === '1,0')).toBe(true);
    expect(fx?.bannerKey).toBe('fx.tileMerged');
    expect(fx?.bannerValue).toBe(8);
  });
});

describe('GameSessionViewModel live placement preview (Lines, Fit, Sort)', () => {
  it('should_highlight_valid_green_preview_and_invalid_red_preview_when_dragging_in_hexa_lines', async () => {
    // Arrange
    const container = createContainer({ clock: { now: () => 0 }, logger: quietLogger });
    const session = container.createGameSession();
    await session.start({ gameId: 'hexa-lines', seed: 7 });

    // Act: preview valid center placement, then drop it, then preview same occupied spot
    session.setPreview(0, { q: 0, r: 0 });
    const validView = session.view!;
    await session.dispatch({ type: 'dropItem', index: 0, coord: { q: 0, r: 0 } });
    session.setPreview(1, { q: 0, r: 0 });
    const invalidView = session.view!;

    // Assert
    expect(validView.previewValid).toBe(true);
    expect(validView.board.cells.some(c => c.visual.emphasis === 'preview')).toBe(true);
    expect(invalidView.previewValid).toBe(false);
    const centerAfter = invalidView.board.cells.find(c => toKey(c.coord) === '0,0');
    expect(centerAfter?.visual.emphasis).toBe('invalid');
  });

  it('should_highlight_valid_green_and_invalid_red_cells_when_dragging_in_hexa_fit', async () => {
    // Arrange
    const container = createContainer({ clock: { now: () => 0 }, logger: quietLogger });
    const level = await container.levels.get('hexa-fit', 'fit-01');
    if (level === undefined) throw new Error('expected fit-01');
    const session = container.createGameSession();
    await session.start({ gameId: 'hexa-fit', level });

    // Act: valid anchor (0,0) for piece 0 vs out-of-bounds anchor (10,10)
    session.setPreview(0, { q: 0, r: 0 });
    const validView = session.view!;
    await session.dispatch({ type: 'dropItem', index: 0, coord: { q: 0, r: 0 } });
    session.setPreview(1, { q: 0, r: 0 });
    const overlapView = session.view!;

    // Assert
    expect(validView.previewValid).toBe(true);
    expect(validView.board.cells.some(c => c.visual.emphasis === 'preview')).toBe(true);
    expect(overlapView.previewValid).toBe(false);
    expect(overlapView.board.cells.some(c => c.visual.emphasis === 'invalid')).toBe(true);
  });

  it('should_preview_offered_stack_green_on_empty_and_red_on_occupied_when_dragging_in_hexa_sort', async () => {
    // Arrange
    const container = createContainer({ clock: { now: () => 0 }, logger: quietLogger });
    const session = container.createGameSession();
    await session.start({ gameId: 'hexa-sort', seed: 7 });
    const emptyCoord = session.view!.board.cells.find(c => c.visual.kind === 'empty')!.coord;

    // Act
    session.setPreview(null, emptyCoord);
    const validView = session.view!;
    await session.dispatch({ type: 'dropItem', index: null, coord: emptyCoord });
    const occupiedCoord = session.view!.board.cells.find(c => c.visual.kind === 'stack')!.coord;
    session.setPreview(null, occupiedCoord);
    const invalidView = session.view!;

    // Assert
    expect(validView.previewValid).toBe(true);
    const previewCell = validView.board.cells.find(c => toKey(c.coord) === toKey(emptyCoord));
    expect(previewCell?.visual.emphasis).toBe('preview');
    expect(previewCell?.visual.kind).toBe('stack');

    expect(invalidView.previewValid).toBe(false);
    const blockedCell = invalidView.board.cells.find(c => toKey(c.coord) === toKey(occupiedCoord));
    expect(blockedCell?.visual.emphasis).toBe('invalid');
  });

  it('should_produce_ordered_playback_steps_and_level_objective_when_playing_hexa_sort', async () => {
    // Arrange
    const container = createContainer({ clock: { now: () => 0 }, logger: quietLogger });
    const level = await container.levels.get('hexa-sort', 'sort-01');
    if (level === undefined) throw new Error('expected sort-01');
    const session = container.createGameSession();
    await session.start({ gameId: 'hexa-sort', level });

    // Act: replay first 2 moves of sort-01 to trigger placement + transfer + clear playback
    await session.dispatch({ type: 'dropItem', index: null, coord: { q: 0, r: 1 } });
    const afterFirst = session.view!;
    await session.dispatch({ type: 'dropItem', index: null, coord: { q: 0, r: 0 } });
    const afterSecond = session.view!;

    // Assert
    expect(afterFirst.objective).toEqual({
      labelKey: 'game.objectiveStacks',
      current: 0,
      target: 3,
    });
    expect(afterFirst.lastTransition?.playback?.[0]?.action.kind).toBe('place');
    expect(afterSecond.lastTransition?.playback?.some(step => step.action.kind === 'transfer')).toBe(true);
    expect(afterSecond.outcome).toBe('playing');
  });
});
