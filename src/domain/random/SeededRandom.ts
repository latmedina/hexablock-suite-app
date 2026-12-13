import type { IRandom } from './IRandom';

/**
 * Deterministic PRNG based on mulberry32 (public domain, Tommy Ettinger).
 * Source: https://gist.github.com/tommyettinger/46a874533244883189143505d203312c
 * Chosen for its 32-bit state, which fits in a number and is trivial to snapshot.
 */
export class SeededRandom implements IRandom {
  private state: number;

  constructor(seed: number) {
    if (!Number.isFinite(seed)) throw new RangeError('Seed must be a finite number.');
    this.state = seed >>> 0;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  nextInt(maxExclusive: number): number {
    if (!Number.isSafeInteger(maxExclusive) || maxExclusive < 1) {
      throw new RangeError('maxExclusive must be a positive integer.');
    }
    return Math.floor(this.next() * maxExclusive);
  }

  snapshot(): number {
    return this.state;
  }

  restore(snapshot: number): void {
    this.state = snapshot >>> 0;
  }
}
