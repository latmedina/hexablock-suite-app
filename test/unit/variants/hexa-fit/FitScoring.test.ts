import { FitScoring, HexaFitRules, fitScore, fitStars, starsFor, type FitState } from '../../../../src/domain/variants/hexa-fit';
import { c, FakeClock, smallSpec } from './fixtures';

const solved = (elapsedMs: number, moves: number): { before: FitState; after: FitState } => {
  const rules = new HexaFitRules(smallSpec(), new FakeClock());
  const before = rules.apply(rules.initialState(), { type: 'place', pieceId: 'p1', rotation: 1, anchor: c(0, 0) });
  const placed = rules.apply(before, { type: 'place', pieceId: 'p2', rotation: 0, anchor: c(1, 0) });
  return { before, after: { ...placed, elapsedMs, moves } };
};

describe('Hexa Fit scoring', () => {
  it('should_score_860_with_2_stars_when_6_pieces_take_9_moves_and_80_seconds', () => {
    // Arrange
    const result = { moves: 9, par: 6, seconds: 80, timeLimitSec: 120 };

    // Act
    const score = fitScore(result.moves, result.par, result.seconds);
    const stars = fitStars(result);

    // Assert
    expect(score).toBe(860);
    expect(stars).toBe(2);
  });

  it('should_score_100_when_formula_drops_below_the_minimum', () => {
    // Arrange
    const moves = 60;

    // Act
    const score = fitScore(moves, 6, 500);

    // Assert
    expect(score).toBe(100);
  });

  it('should_give_3_stars_when_moves_equal_par_and_time_is_within_limit', () => {
    // Arrange
    const result = { moves: 6, par: 6, seconds: 30, timeLimitSec: 30 };

    // Act
    const stars = fitStars(result);

    // Assert
    expect(stars).toBe(3);
  });

  it('should_give_2_stars_when_moves_equal_par_but_time_exceeds_limit', () => {
    // Arrange
    const result = { moves: 6, par: 6, seconds: 31, timeLimitSec: 30 };

    // Act
    const stars = fitStars(result);

    // Assert
    expect(stars).toBe(2);
  });

  it('should_give_1_star_when_moves_exceed_twice_par', () => {
    // Arrange
    const result = { moves: 13, par: 6, seconds: 10, timeLimitSec: 30 };

    // Act
    const stars = fitStars(result);

    // Assert
    expect(stars).toBe(1);
  });

  it('should_award_full_score_when_turn_covers_the_figure', () => {
    // Arrange
    const { before, after } = solved(80_900, 9);

    // Act
    const points = new FitScoring().score(before, after, []);

    // Assert
    expect(points).toBe(1000 - 20 * (9 - 2) - 80);
  });

  it('should_award_no_points_when_figure_is_not_covered', () => {
    // Arrange
    const { before } = solved(5_000, 1);
    const rules = new HexaFitRules(smallSpec(), new FakeClock());
    const start = rules.initialState();

    // Act
    const points = new FitScoring().score(start, before, []);

    // Assert
    expect(points).toBe(0);
  });

  it('should_return_zero_stars_when_game_is_not_won', () => {
    // Arrange
    const { before } = solved(0, 1);

    // Act
    const stars = starsFor(before);

    // Assert
    expect(stars).toBe(0);
  });

  it('should_return_level_stars_when_game_is_won', () => {
    // Arrange
    const { after } = solved(20_000, 2);
    const won: FitState = { ...after, outcome: 'victory' };

    // Act
    const stars = starsFor(won);

    // Assert
    expect(stars).toBe(3);
  });
});
