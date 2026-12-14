import { layoutStack, MAX_VISIBLE_TILES, shade } from '../../../src/ui/components/board/stackLayout';

describe('layoutStack', () => {
  const center = { x: 100, y: 100 };

  it('should_draw_one_tile_per_layer_when_the_stack_is_short', () => {
    // Arrange / Act
    const layout = layoutStack(center, 40, 4);

    // Assert
    expect(layout.tiles.map(t => t.index)).toEqual([0, 1, 2, 3]);
    expect(layout.tiles.every(t => t.face.length === 6 && t.side.length === 8)).toBe(true);
  });

  it('should_keep_only_the_top_tiles_when_the_stack_is_taller_than_the_cap', () => {
    // Arrange / Act
    const layout = layoutStack(center, 40, 12);

    // Assert
    expect(layout.tiles).toHaveLength(MAX_VISIBLE_TILES);
    expect(layout.tiles[layout.tiles.length - 1]?.index).toBe(11);
  });

  it('should_stack_tiles_upwards_when_layers_go_from_bottom_to_top', () => {
    // Arrange / Act
    const [bottom, , top] = layoutStack(center, 40, 3).tiles;

    // Assert
    expect(top?.face[0]?.y).toBeLessThan(bottom?.face[0]?.y ?? 0);
  });

  it('should_keep_the_tower_inside_the_cell_when_the_stack_is_at_the_cap', () => {
    // Arrange
    const size = 40;

    // Act
    const ys = layoutStack(center, size, MAX_VISIBLE_TILES).tiles.flatMap(t => [...t.face, ...t.side].map(p => p.y));

    // Assert
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(center.y - size);
    expect(Math.max(...ys)).toBeLessThanOrEqual(center.y + size);
  });
});

describe('layoutStack shadow', () => {
  it('should_put_the_shadow_below_the_tower_when_a_stack_is_drawn', () => {
    // Arrange / Act
    const layout = layoutStack({ x: 100, y: 100 }, 40, 3);
    const lowestTile = Math.max(...layout.tiles.flatMap(t => t.side.map(p => p.y)));

    // Assert
    expect(layout.shadow.center.y).toBeGreaterThan(lowestTile - layout.shadow.ry);
    expect(layout.shadow.rx).toBeGreaterThan(0);
  });
});

describe('shade', () => {
  it('should_darken_each_channel_when_the_colour_is_hex', () => {
    // Arrange / Act / Assert
    expect(shade('#ffffff', 0.5)).toBe('#808080');
  });

  it('should_return_the_input_when_the_colour_is_not_hex', () => {
    // Arrange / Act / Assert
    expect(shade('tomato')).toBe('tomato');
  });
});
