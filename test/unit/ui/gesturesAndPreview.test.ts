import { createContainer } from '../../../src/main/container';
import {
  boardBounds,
  hexToPixel,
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
});
