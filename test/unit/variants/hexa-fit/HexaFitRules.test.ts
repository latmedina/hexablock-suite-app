import { HexaFitRules, type FitMove, type FitState } from '../../../../src/domain/variants/hexa-fit';
import { c, FakeClock, smallSpec } from './fixtures';

const setup = () => {
  const clock = new FakeClock(1_000);
  const rules = new HexaFitRules(smallSpec(), clock);
  return { clock, rules, state: rules.initialState() };
};
const play = (rules: HexaFitRules, state: FitState, move: FitMove): FitState => rules.resolve(rules.apply(state, move)).state;
const placeP1 = (anchor = c(0, 0), rotation: 0 | 1 = 1): FitMove => ({ type: 'place', pieceId: 'p1', rotation, anchor });

describe('Hexa Fit rules', () => {
  it('should_start_with_empty_figure_and_par_equal_to_pieces_when_level_loads', () => {
    // Arrange
    const { rules } = setup();

    // Act
    const state = rules.initialState();

    // Assert
    expect([...state.board.shape.coords()]).toHaveLength(3);
    expect([...state.board.shape.coords()].every(cell => state.board.isEmpty(cell))).toBe(true);
    expect(state.par).toBe(2);
    expect(state.moves).toBe(0);
    expect(state.outcome).toBe('playing');
    expect(state.elapsedMs).toBe(0);
  });

  it('should_reject_place_with_cell_occupied_when_piece_overlaps_another', () => {
    // Arrange
    const { rules, state } = setup();
    const withP1 = play(rules, state, placeP1());

    // Act
    const reason = rules.validate(withP1, { type: 'place', pieceId: 'p2', rotation: 0, anchor: c(0, 1) });

    // Assert
    expect(reason).toBe('move.cellOccupied');
  });

  it('should_reject_place_with_outside_board_when_piece_leaves_figure', () => {
    // Arrange
    const { rules, state } = setup();

    // Act
    const reason = rules.validate(state, placeP1(c(1, 0), 0));

    // Assert
    expect(reason).toBe('move.outsideBoard');
  });

  it('should_accept_place_when_rotated_piece_fits_inside_figure', () => {
    // Arrange
    const { rules, state } = setup();

    // Act
    const reason = rules.validate(state, placeP1());

    // Assert
    expect(reason).toBeNull();
  });

  it('should_reject_place_when_piece_is_already_placed', () => {
    // Arrange
    const { rules, state } = setup();
    const withP2 = play(rules, state, { type: 'place', pieceId: 'p2', rotation: 0, anchor: c(1, 0) });

    // Act
    const reason = rules.validate(withP2, { type: 'place', pieceId: 'p2', rotation: 0, anchor: c(0, 0) });

    // Assert
    expect(reason).toBe('move.pieceAlreadyPlaced');
  });

  it('should_reject_remove_when_piece_is_not_placed', () => {
    // Arrange
    const { rules, state } = setup();

    // Act
    const reason = rules.validate(state, { type: 'remove', pieceId: 'p1' });

    // Assert
    expect(reason).toBe('move.pieceNotPlaced');
  });

  it('should_reject_move_when_piece_id_is_unknown', () => {
    // Arrange
    const { rules, state } = setup();

    // Act
    const reason = rules.validate(state, { type: 'rotate', pieceId: 'nope' });

    // Assert
    expect(reason).toBe('move.noPiece');
  });

  it('should_reject_place_when_rotation_is_not_between_0_and_5', () => {
    // Arrange
    const { rules, state } = setup();

    // Act
    const reason = rules.validate(state, { type: 'place', pieceId: 'p2', rotation: 6 as 0, anchor: c(0, 0) });

    // Assert
    expect(reason).toBe('move.invalidRotation');
  });

  it('should_fill_cells_with_piece_id_and_count_one_move_when_piece_is_placed', () => {
    // Arrange
    const { rules, state } = setup();

    // Act
    const next = play(rules, state, placeP1());

    // Assert
    expect(next.board.get(c(0, 0))).toBe('p1');
    expect(next.board.get(c(0, 1))).toBe('p1');
    expect(next.board.isEmpty(c(1, 0))).toBe(true);
    expect(next.moves).toBe(1);
    expect(state.board.isEmpty(c(0, 0))).toBe(true);
  });

  it('should_empty_cells_and_count_one_move_when_piece_is_removed', () => {
    // Arrange
    const { rules, state } = setup();
    const withP1 = play(rules, state, placeP1());

    // Act
    const next = play(rules, withP1, { type: 'remove', pieceId: 'p1' });

    // Assert
    expect(next.board.isEmpty(c(0, 0))).toBe(true);
    expect(next.board.isEmpty(c(0, 1))).toBe(true);
    expect(next.placements['p1']).toBeUndefined();
    expect(next.moves).toBe(2);
  });

  it('should_change_orientation_without_counting_move_when_unplaced_piece_is_rotated', () => {
    // Arrange
    const { rules, state } = setup();

    // Act
    const next = play(rules, state, { type: 'rotate', pieceId: 'p1' });

    // Assert
    expect(next.orientations['p1']).toBe(1);
    expect(next.moves).toBe(0);
  });

  it('should_rotate_placed_piece_around_anchor_when_rotated_piece_fits', () => {
    // Arrange
    const { rules, state } = setup();
    const withP1 = play(rules, state, placeP1(c(0, 0), 0));

    // Act
    const reason = rules.validate(withP1, { type: 'rotate', pieceId: 'p1' });
    const next = play(rules, withP1, { type: 'rotate', pieceId: 'p1' });

    // Assert
    expect(reason).toBeNull();
    expect(next.board.get(c(0, 0))).toBe('p1');
    expect(next.board.get(c(0, 1))).toBe('p1');
    expect(next.board.isEmpty(c(1, 0))).toBe(true);
    expect(next.moves).toBe(1);
  });

  it('should_reject_rotate_when_rotated_placed_piece_leaves_figure', () => {
    // Arrange
    const { rules, state } = setup();
    const withP1 = play(rules, state, placeP1());

    // Act
    const reason = rules.validate(withP1, { type: 'rotate', pieceId: 'p1' });

    // Assert
    expect(reason).toBe('move.outsideBoard');
  });

  it('should_emit_piece_rotated_when_rotate_is_resolved', () => {
    // Arrange
    const { rules, state } = setup();

    // Act
    const { events } = rules.resolve(rules.apply(state, { type: 'rotate', pieceId: 'p2' }));

    // Assert
    expect(events).toEqual([{ type: 'PieceRotated' }]);
  });

  it('should_emit_no_event_when_place_is_resolved', () => {
    // Arrange
    const { rules, state } = setup();

    // Act
    const { events } = rules.resolve(rules.apply(state, placeP1()));

    // Assert
    expect(events).toEqual([]);
  });

  it('should_report_victory_when_every_figure_cell_is_covered', () => {
    // Arrange
    const { rules, state } = setup();
    const withP1 = play(rules, state, placeP1());

    // Act
    const covered = play(rules, withP1, { type: 'place', pieceId: 'p2', rotation: 0, anchor: c(1, 0) });

    // Assert
    expect(rules.outcome(withP1)).toBe('playing');
    expect(rules.outcome(covered)).toBe('victory');
  });

  it('should_record_elapsed_time_since_start_when_move_is_applied', () => {
    // Arrange
    const { clock, rules, state } = setup();
    clock.advance(12_500);

    // Act
    const next = play(rules, state, placeP1());

    // Assert
    expect(next.elapsedMs).toBe(12_500);
  });
});
