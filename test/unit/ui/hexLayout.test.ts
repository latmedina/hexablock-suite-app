import { boardBounds, hexCorners, hexToPixel } from '../../../src/ui/components/board/hexLayout';
import { HexagonShape } from '../../../src/domain/board';

const SQRT3 = Math.sqrt(3);

describe('hexLayout (pointy-top)', () => {
  it('should_return_the_origin_when_the_coord_is_the_center', () => {
    // Arrange
    const coord = { q: 0, r: 0 };

    // Act
    const point = hexToPixel(coord, 10);

    // Assert
    expect(point.x).toBeCloseTo(0);
    expect(point.y).toBeCloseTo(0);
  });

  it('should_move_right_by_sqrt3_times_size_when_q_grows_by_one', () => {
    // Arrange
    const coord = { q: 1, r: 0 };

    // Act
    const point = hexToPixel(coord, 10);

    // Assert
    expect(point.x).toBeCloseTo(SQRT3 * 10);
    expect(point.y).toBeCloseTo(0);
  });

  it('should_move_down_and_half_right_when_r_grows_by_one', () => {
    // Arrange
    const coord = { q: 0, r: 1 };

    // Act
    const point = hexToPixel(coord, 10);

    // Assert
    expect(point.x).toBeCloseTo((SQRT3 / 2) * 10);
    expect(point.y).toBeCloseTo(15);
  });

  it('should_return_six_corners_at_size_distance_with_a_top_vertex_when_drawing_a_hex', () => {
    // Arrange
    const center = { x: 5, y: 5 };

    // Act
    const corners = hexCorners(center, 10);

    // Assert
    expect(corners).toHaveLength(6);
    corners.forEach(c => expect(Math.hypot(c.x - 5, c.y - 5)).toBeCloseTo(10));
    expect(corners.some(c => Math.abs(c.x - 5) < 1e-9 && c.y < 5)).toBe(true);
  });

  it('should_cover_one_hex_when_the_board_has_a_single_cell', () => {
    // Arrange
    const coords = [{ q: 0, r: 0 }];

    // Act
    const bounds = boardBounds(coords, 10);

    // Assert
    expect(bounds.minX).toBeCloseTo((-SQRT3 / 2) * 10);
    expect(bounds.minY).toBeCloseTo(-10);
    expect(bounds.width).toBeCloseTo(SQRT3 * 10);
    expect(bounds.height).toBeCloseTo(20);
  });

  it('should_cover_the_whole_hexagon_when_the_board_has_radius_2', () => {
    // Arrange
    const coords = [...new HexagonShape(2).coords()];

    // Act
    const bounds = boardBounds(coords, 10);

    // Assert
    expect(bounds.width).toBeCloseTo(5 * SQRT3 * 10);
    expect(bounds.height).toBeCloseTo(80);
  });
});
