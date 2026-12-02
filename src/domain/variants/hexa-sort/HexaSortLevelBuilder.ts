import type { LevelDefinition } from '../../IVariantFactory';
import type { HexCoord } from '../../geometry/HexCoord';
import { createColorStack } from './ColorStack';
import type { HexaSortSpec, InitialStackSpec } from './HexaSortTypes';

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

function parseInitialStack(value: unknown, index: number): InitialStackSpec {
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
    return tile;
  });
  return { at, tiles: createColorStack(tiles) };
}

/**
 * Builder pattern: validates a generic LevelDefinition<unknown> and produces a typed HexaSortSpec.
 * Rejects mismatched gameIds or malformed specs before constructing the board.
 */
export class HexaSortLevelBuilder {
  build(level: LevelDefinition<unknown>): HexaSortSpec {
    if (level.gameId !== 'hexa-sort') {
      throw new RangeError(
        `HexaSortLevelBuilder cannot load level for gameId "${level.gameId}".`,
      );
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

    return {
      radius,
      colors: Object.freeze([...(colors as string[])]),
      goals,
      seed,
      blocked: Object.freeze(
        blocked.map((c, idx) => parseCoord(c, `spec.blocked[${idx}]`)),
      ),
      initialStacks: Object.freeze(
        initialStacks.map((entry, idx) => parseInitialStack(entry, idx)),
      ),
    };
  }
}
