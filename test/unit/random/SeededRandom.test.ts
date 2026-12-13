import { SeededRandom } from '../../../src/domain/random';

const take = (rng: SeededRandom, n: number) => Array.from({ length: n }, () => rng.nextInt(1000));

describe('SeededRandom', () => {
  it('should_produce_same_sequence_when_seed_is_the_same', () => {
    // Arrange
    const a = new SeededRandom(42);
    const b = new SeededRandom(42);

    // Act
    const first = take(a, 20);
    const second = take(b, 20);

    // Assert
    expect(first).toEqual(second);
  });

  it('should_produce_different_sequences_when_seeds_differ', () => {
    // Arrange
    const a = new SeededRandom(1);
    const b = new SeededRandom(2);

    // Act / Assert
    expect(take(a, 10)).not.toEqual(take(b, 10));
  });

  it('should_continue_from_saved_point_when_snapshot_is_restored', () => {
    // Arrange
    const rng = new SeededRandom(7);
    take(rng, 5);
    const saved = rng.snapshot();
    const expected = take(rng, 5);

    // Act
    rng.restore(saved);

    // Assert
    expect(take(rng, 5)).toEqual(expected);
  });

  it('should_stay_within_bounds_when_asking_for_integers', () => {
    // Arrange
    const rng = new SeededRandom(99);

    // Act
    const values = Array.from({ length: 500 }, () => rng.nextInt(6));

    // Assert
    expect(values.every(v => Number.isInteger(v) && v >= 0 && v < 6)).toBe(true);
  });
});
