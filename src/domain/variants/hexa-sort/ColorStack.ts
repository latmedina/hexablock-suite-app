/** Hexa Sort colour token (mapped to real colours by the UI theme). */
export type Color = string;

/**
 * Immutable cell value for Hexa Sort (`TCell = ColorStack`).
 * Ordered from bottom (`stack[0]`) to top (`stack[stack.length - 1]`).
 */
export type ColorStack = readonly Color[];

export interface TopRunSplit {
  readonly color: Color;
  readonly run: ColorStack;
  readonly remaining: ColorStack | undefined;
}

export function createColorStack(tiles: readonly Color[]): ColorStack {
  if (tiles.length === 0) {
    throw new RangeError('ColorStack must contain at least one tile.');
  }
  return Object.freeze([...tiles]);
}

export function topColor(stack: ColorStack): Color | undefined {
  return stack[stack.length - 1];
}

export function topRunLength(stack: ColorStack): number {
  const top = topColor(stack);
  if (top === undefined) return 0;

  let count = 0;
  for (let i = stack.length - 1; i >= 0; i -= 1) {
    if (stack[i] !== top) break;
    count += 1;
  }
  return count;
}

export function splitTopRun(stack: ColorStack): TopRunSplit {
  const color = topColor(stack);
  if (color === undefined) {
    throw new RangeError('Cannot split top run of an empty ColorStack.');
  }

  const length = topRunLength(stack);
  const splitIndex = stack.length - length;
  const run = Object.freeze(stack.slice(splitIndex));
  const rest = stack.slice(0, splitIndex);

  return {
    color,
    run,
    remaining: rest.length > 0 ? Object.freeze(rest) : undefined,
  };
}

export function appendRun(
  stack: ColorStack,
  incoming: ColorStack,
): ColorStack {
  if (incoming.length === 0) return stack;
  return Object.freeze([...stack, ...incoming]);
}
