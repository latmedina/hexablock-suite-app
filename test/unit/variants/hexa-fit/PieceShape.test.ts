import { footprint, orient, pieceShape } from '../../../../src/domain/variants/hexa-fit';
import { c } from './fixtures';

describe('Hexa Fit piece shape (Composite)', () => {
  it('should_return_every_offset_when_piece_is_built_from_cells', () => {
    // Arrange
    const cells = [c(0, 0), c(1, 0), c(0, 1)];

    // Act
    const shape = pieceShape(cells);

    // Assert
    expect(shape.cells()).toEqual(cells);
  });

  it('should_rotate_every_cell_60_degrees_clockwise_when_piece_is_rotated', () => {
    // Arrange
    const duoEast = pieceShape([c(0, 0), c(1, 0)]);

    // Act
    const rotated = duoEast.rotated();

    // Assert
    expect(rotated.cells()).toEqual([c(0, 0), c(0, 1)]);
  });

  it('should_return_original_cells_when_piece_is_rotated_six_times', () => {
    // Arrange
    const shape = pieceShape([c(0, 0), c(1, 0), c(1, -1)]);

    // Act
    const rotated = orient(shape, 6);

    // Assert
    expect(rotated.cells()).toEqual(shape.cells());
  });

  it('should_keep_original_piece_unchanged_when_rotated_copy_is_created', () => {
    // Arrange
    const shape = pieceShape([c(0, 0), c(1, 0)]);

    // Act
    shape.rotated();

    // Assert
    expect(shape.cells()).toEqual([c(0, 0), c(1, 0)]);
  });

  it('should_place_rotated_cells_relative_to_anchor_when_footprint_is_computed', () => {
    // Arrange
    const shape = pieceShape([c(0, 0), c(1, 0)]);

    // Act
    const cells = footprint(shape, 1, c(2, -1));

    // Assert
    expect(cells).toEqual([c(2, -1), c(2, 0)]);
  });
});
