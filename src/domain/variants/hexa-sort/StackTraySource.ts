import type { IPieceSource } from '../../pieces/IPieceSource';
import type { IRandom } from '../../random/IRandom';
import { createColorStack, type Color, type ColorStack } from './ColorStack';

const MIN_STACK_TILES = 2;
const MAX_STACK_TILES = 6;
const MAX_STACK_COLORS = 3;

/**
 * Pure deterministic stack draw using an injected IRandom (SeededRandom):
 * 2–6 tiles partitioned into 1–3 contiguous colour runs from the level palette.
 */
export function drawRandomStack(
  colors: readonly Color[],
  rng: IRandom,
): ColorStack {
  if (colors.length < 2) {
    throw new RangeError('Hexa Sort requires at least 2 colours.');
  }

  const totalTiles =
    MIN_STACK_TILES + rng.nextInt(MAX_STACK_TILES - MIN_STACK_TILES + 1);
  const maxRuns = Math.min(MAX_STACK_COLORS, totalTiles, colors.length);
  const runCount = 1 + rng.nextInt(maxRuns);

  const tiles: Color[] = [];
  let remaining = totalTiles;
  let previousColor: Color | undefined;

  for (let r = 0; r < runCount; r += 1) {
    const runsLeft = runCount - r - 1;
    const runSize =
      runsLeft === 0 ? remaining : 1 + rng.nextInt(remaining - runsLeft);
    remaining -= runSize;

    const pool =
      previousColor === undefined
        ? colors
        : colors.filter((c) => c !== previousColor);
    const chosen = pool[rng.nextInt(pool.length)];
    if (chosen === undefined) {
      throw new Error('Colour pool unexpectedly empty.');
    }
    previousColor = chosen;

    for (let i = 0; i < runSize; i += 1) {
      tiles.push(chosen);
    }
  }

  return createColorStack(tiles);
}

/** Seeded IPieceSource<ColorStack> backed by an injected IRandom (SeededRandom). */
export class StackTraySource implements IPieceSource<ColorStack> {
  private readonly colors: readonly Color[];
  private readonly buffer: ColorStack[] = [];

  constructor(
    colors: readonly Color[],
    private readonly rng: IRandom,
  ) {
    if (colors.length < 2) {
      throw new RangeError('StackTraySource requires at least 2 colours.');
    }
    this.colors = Object.freeze([...colors]);
  }

  next(): ColorStack {
    this.ensure(1);
    const stack = this.buffer.shift();
    if (stack === undefined) {
      throw new Error('Failed to draw ColorStack.');
    }
    return stack;
  }

  peek(count: number): readonly ColorStack[] {
    if (count <= 0) return [];
    this.ensure(count);
    return this.buffer.slice(0, count);
  }

  hasNext(): boolean {
    return true;
  }

  private ensure(count: number): void {
    while (this.buffer.length < count) {
      this.buffer.push(drawRandomStack(this.colors, this.rng));
    }
  }
}
