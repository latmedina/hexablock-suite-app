import { FitLevelBuilder } from '../../../../src/domain/variants/hexa-fit';
import { c, smallLevel, smallSpec } from './fixtures';

describe('Hexa Fit level builder', () => {
  it('should_return_typed_spec_when_definition_follows_game_rules_format', () => {
    // Arrange
    const level = smallLevel();

    // Act
    const spec = FitLevelBuilder.fromDefinition(level);

    // Assert
    expect(spec).toEqual(smallSpec());
  });

  it('should_throw_when_game_id_is_not_hexa_fit', () => {
    // Arrange
    const level = { ...smallLevel(), gameId: 'hexa-sort' };

    // Act
    const build = () => FitLevelBuilder.fromDefinition(level);

    // Assert
    expect(build).toThrow(/hexa-fit/);
  });

  it('should_throw_when_figure_has_no_cells', () => {
    // Arrange
    const level = smallLevel({ ...smallSpec(), cells: [] });

    // Act
    const build = () => FitLevelBuilder.fromDefinition(level);

    // Assert
    expect(build).toThrow(/cells/);
  });

  it('should_throw_when_a_coordinate_is_not_an_integer', () => {
    // Arrange
    const level = smallLevel({ ...smallSpec(), cells: [c(0, 0), { q: 0.5, r: 0 }] });

    // Act
    const build = () => FitLevelBuilder.fromDefinition(level);

    // Assert
    expect(build).toThrow(/coordinate/);
  });

  it('should_throw_when_piece_ids_repeat', () => {
    // Arrange
    const spec = smallSpec();
    const level = smallLevel({ ...spec, pieces: [spec.pieces[0], spec.pieces[0]] });

    // Act
    const build = () => FitLevelBuilder.fromDefinition(level);

    // Assert
    expect(build).toThrow(/p1/);
  });

  it('should_throw_when_solution_references_unknown_piece', () => {
    // Arrange
    const level = smallLevel({ ...smallSpec(), solution: [{ pieceId: 'ghost', rotation: 0, anchor: c(0, 0) }] });

    // Act
    const build = () => FitLevelBuilder.fromDefinition(level);

    // Assert
    expect(build).toThrow(/ghost/);
  });

  it('should_throw_when_solution_rotation_is_out_of_range', () => {
    // Arrange
    const level = smallLevel({ ...smallSpec(), solution: [{ pieceId: 'p1', rotation: 7, anchor: c(0, 0) }] });

    // Act
    const build = () => FitLevelBuilder.fromDefinition(level);

    // Assert
    expect(build).toThrow(/rotation/);
  });

  it('should_throw_when_time_limit_is_not_positive', () => {
    // Arrange
    const level = smallLevel({ ...smallSpec(), timeLimitSec: 0 });

    // Act
    const build = () => FitLevelBuilder.fromDefinition(level);

    // Assert
    expect(build).toThrow(/timeLimitSec/);
  });
});
