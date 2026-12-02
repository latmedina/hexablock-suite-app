/**
 * Injectable random source. Variants never call Math.random(): tests pass a fixed seed
 * and get the same game every time (assignment section 1.4).
 */
export interface IRandom {
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [0, maxExclusive). */
  nextInt(maxExclusive: number): number;
  /** Opaque internal state, stored in a state snapshot so Hexa Merge's undo restores the generator too. */
  snapshot(): number;
  restore(snapshot: number): void;
}
