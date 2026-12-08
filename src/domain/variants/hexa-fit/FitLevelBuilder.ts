import { CustomShape } from '../../board/CustomShape';
import { HexBoard } from '../../board/HexBoard';
import type { HexCoord } from '../../geometry/HexCoord';
import type { LevelDefinition } from '../../IVariantFactory';
import { isRotation, type FitLevelSpec, type FitState, type PieceId, type Rotation } from './HexaFitTypes';
import { pieceShape } from './PieceShape';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const coord = (value: unknown, where: string): HexCoord => {
  if (!isRecord(value) || !Number.isSafeInteger(value['q']) || !Number.isSafeInteger(value['r'])) {
    throw new TypeError(`${where}: every coordinate needs integer q and r.`);
  }
  return { q: value['q'] as number, r: value['r'] as number };
};

const coords = (value: unknown, where: string): HexCoord[] => {
  if (!Array.isArray(value) || value.length === 0) throw new TypeError(`${where}: cells must be a non-empty array.`);
  return value.map(item => coord(item, where));
};

/**
 * Builder: validates a level envelope of docs/specs/game-rules-v1.md and builds the
 * initial state of Hexa Fit. Bundled JSON levels and API levels pass through here.
 */
export class FitLevelBuilder {
  static fromDefinition(definition: LevelDefinition<unknown>): FitLevelSpec {
    if (definition.gameId !== 'hexa-fit') throw new TypeError(`Level ${definition.levelId} is not a hexa-fit level.`);
    const spec = definition.spec;
    if (!isRecord(spec)) throw new TypeError(`Level ${definition.levelId}: spec must be an object.`);

    const cells = coords(spec['cells'], 'figure');

    if (!Array.isArray(spec['pieces']) || spec['pieces'].length === 0) throw new TypeError('pieces must be a non-empty array.');
    const ids = new Set<PieceId>();
    const pieces = spec['pieces'].map((raw: unknown) => {
      if (!isRecord(raw) || typeof raw['id'] !== 'string' || raw['id'] === '') throw new TypeError('Every piece needs a string id.');
      const id = raw['id'];
      if (ids.has(id)) throw new TypeError(`Piece id ${id} is repeated.`);
      ids.add(id);
      return { id, cells: coords(raw['cells'], `piece ${id}`) };
    });

    if (!Array.isArray(spec['solution'])) throw new TypeError('solution must be an array.');
    const solution = spec['solution'].map((raw: unknown) => {
      if (!isRecord(raw) || typeof raw['pieceId'] !== 'string' || !ids.has(raw['pieceId'])) {
        throw new TypeError(`Solution step refers to unknown piece ${String(isRecord(raw) ? raw['pieceId'] : raw)}.`);
      }
      if (!isRotation(raw['rotation'])) throw new RangeError(`Solution rotation of ${raw['pieceId']} must be 0 to 5.`);
      return { pieceId: raw['pieceId'], rotation: raw['rotation'], anchor: coord(raw['anchor'], `solution ${raw['pieceId']}`) };
    });

    const timeLimitSec = spec['timeLimitSec'];
    if (typeof timeLimitSec !== 'number' || !Number.isFinite(timeLimitSec) || timeLimitSec <= 0) {
      throw new RangeError('timeLimitSec must be a positive number.');
    }

    return { cells, pieces, solution, timeLimitSec };
  }

  static initialState(spec: FitLevelSpec, startedAtMs: number): FitState {
    const pieces = spec.pieces.map(piece => ({ id: piece.id, shape: pieceShape(piece.cells) }));
    const orientations: Record<PieceId, Rotation> = {};
    for (const piece of pieces) orientations[piece.id] = 0;
    return {
      board: new HexBoard<PieceId>(new CustomShape(spec.cells)),
      score: 0,
      outcome: 'playing',
      pieces,
      orientations,
      placements: {},
      moves: 0,
      par: pieces.length,
      timeLimitSec: spec.timeLimitSec,
      startedAtMs,
      elapsedMs: 0,
      lastAction: null,
    };
  }
}
