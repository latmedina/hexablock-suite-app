import type { LevelDefinition } from '../../IVariantFactory';
import { HexagonShape } from '../../board';
import { toKey, type HexCoord } from '../../geometry/HexCoord';
import { createColorStack, topRunLength } from './ColorStack';
import { HexaSortRules } from './HexaSortRules';
import {
  SORT_CLEAR_THRESHOLD,
  type HexaSortSpec,
  type HexaSortState,
  type InitialStackSpec,
} from './HexaSortTypes';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseCoord(value: unknown, label: string): HexCoord {
  if (
    !isRecord(value) ||
    typeof value.q !== 'number' ||
    typeof value.r !== 'number' ||
    !Number.isSafeInteger(value.q) ||
    !Number.isSafeInteger(value.r)
  ) {
    throw new RangeError(`${label} must be an integer axial coord { q, r }.`);
  }
  return { q: value.q, r: value.r };
}

function parseInitialStack(
  value: unknown,
  index: number,
  palette: ReadonlySet<string>,
): InitialStackSpec {
  if (!isRecord(value) || !Array.isArray(value.tiles)) {
    throw new RangeError(
      `initialStacks[${index}] must have 'at' and non-empty 'tiles'.`,
    );
  }
  const at = parseCoord(value.at, `initialStacks[${index}].at`);
  const tiles = value.tiles.map((tile, tIdx) => {
    if (typeof tile !== 'string' || tile.trim().length === 0) {
      throw new RangeError(
        `initialStacks[${index}].tiles[${tIdx}] must be a non-empty colour string.`,
      );
    }
    if (!palette.has(tile)) {
      throw new RangeError(
        `initialStacks[${index}].tiles[${tIdx}] colour "${tile}" is not in spec.colors.`,
      );
    }
    return tile;
  });

  const stack = createColorStack(tiles);
  if (topRunLength(stack) >= SORT_CLEAR_THRESHOLD) {
    throw new RangeError(
      `initialStacks[${index}] starts with a top run >= ${SORT_CLEAR_THRESHOLD}.`,
    );
  }

  return { at, tiles: stack };
}

/**
 * Builder pattern for Hexa Sort levels (LEVEL-02 / #50):
 * validates the shared LevelDefinition<unknown> header and variant spec invariants
 * (unique colours, valid board coordinates, non-overlapping blocked/initial stacks,
 * at least one open empty cell) and builds either the typed HexaSortSpec or initial HexaSortState.
 */
export class SortLevelBuilder {
  build(level: LevelDefinition<unknown>): HexaSortSpec {
    if (level.gameId !== 'hexa-sort') {
      throw new RangeError(
        `SortLevelBuilder cannot load level for gameId "${level.gameId}".`,
      );
    }
    if (typeof level.levelId !== 'string' || level.levelId.trim().length === 0) {
      throw new RangeError('Hexa Sort level.levelId must be a non-empty string.');
    }
    if (!Number.isSafeInteger(level.order) || level.order < 1) {
      throw new RangeError('Hexa Sort level.order must be an integer >= 1.');
    }
    if (!Number.isSafeInteger(level.version) || level.version < 1) {
      throw new RangeError('Hexa Sort level.version must be an integer >= 1.');
    }
    if (!isRecord(level.spec)) {
      throw new RangeError('Hexa Sort level spec must be an object.');
    }

    const { radius, colors, goals, seed, blocked, initialStacks } = level.spec;

    if (
      typeof radius !== 'number' ||
      !Number.isSafeInteger(radius) ||
      radius < 1
    ) {
      throw new RangeError('Hexa Sort spec.radius must be an integer >= 1.');
    }
    if (
      !Array.isArray(colors) ||
      colors.length < 2 ||
      colors.some((c) => typeof c !== 'string' || c.trim().length === 0)
    ) {
      throw new RangeError(
        'Hexa Sort spec.colors must contain at least 2 colour strings.',
      );
    }

    const typedColors = colors as string[];
    const palette = new Set<string>(typedColors);
    if (palette.size !== typedColors.length) {
      throw new RangeError('Hexa Sort spec.colors must not contain duplicates.');
    }

    if (
      typeof goals !== 'number' ||
      !Number.isSafeInteger(goals) ||
      goals < 1
    ) {
      throw new RangeError('Hexa Sort spec.goals must be an integer >= 1.');
    }
    if (typeof seed !== 'number' || !Number.isFinite(seed)) {
      throw new RangeError('Hexa Sort spec.seed must be a finite number.');
    }
    if (!Array.isArray(blocked)) {
      throw new RangeError('Hexa Sort spec.blocked must be an array.');
    }
    if (!Array.isArray(initialStacks)) {
      throw new RangeError('Hexa Sort spec.initialStacks must be an array.');
    }

    const baseShape = new HexagonShape(radius);
    const totalCells = [...baseShape.coords()].length;

    const parsedBlocked: HexCoord[] = [];
    const blockedKeys = new Set<string>();
    for (let idx = 0; idx < blocked.length; idx += 1) {
      const coord = parseCoord(blocked[idx], `spec.blocked[${idx}]`);
      if (!baseShape.contains(coord)) {
        throw new RangeError(
          `spec.blocked[${idx}] (${coord.q},${coord.r}) is outside radius ${radius}.`,
        );
      }
      const key = toKey(coord);
      if (blockedKeys.has(key)) {
        throw new RangeError(
          `spec.blocked[${idx}] duplicates coordinate (${coord.q},${coord.r}).`,
        );
      }
      blockedKeys.add(key);
      parsedBlocked.push(coord);
    }

    const parsedInitialStacks: InitialStackSpec[] = [];
    const occupiedKeys = new Set<string>();
    for (let idx = 0; idx < initialStacks.length; idx += 1) {
      const entry = parseInitialStack(initialStacks[idx], idx, palette);
      if (!baseShape.contains(entry.at)) {
        throw new RangeError(
          `initialStacks[${idx}].at (${entry.at.q},${entry.at.r}) is outside radius ${radius}.`,
        );
      }
      const key = toKey(entry.at);
      if (blockedKeys.has(key)) {
        throw new RangeError(
          `initialStacks[${idx}].at (${entry.at.q},${entry.at.r}) cannot overlap a blocked cell.`,
        );
      }
      if (occupiedKeys.has(key)) {
        throw new RangeError(
          `initialStacks[${idx}].at duplicates coordinate (${entry.at.q},${entry.at.r}).`,
        );
      }
      occupiedKeys.add(key);
      parsedInitialStacks.push(entry);
    }

    const openEmptyCells =
      totalCells - parsedBlocked.length - parsedInitialStacks.length;
    if (openEmptyCells < 1) {
      throw new RangeError(
        'Hexa Sort level must leave at least one empty playable cell.',
      );
    }

    return {
      radius,
      colors: Object.freeze([...typedColors]),
      goals,
      seed,
      blocked: Object.freeze(parsedBlocked),
      initialStacks: Object.freeze(parsedInitialStacks),
    };
  }

  buildInitialState(level: LevelDefinition<unknown>): HexaSortState {
    const spec = this.build(level);
    return new HexaSortRules({ spec }).initialState();
  }
}
