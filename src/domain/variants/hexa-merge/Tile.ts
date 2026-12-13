import type { IMergeable } from '../../capabilities';

/**
 * Hexa Merge cell: a power of two. The assignment says `int`; a primitive cannot implement an
 * interface in TypeScript, so the integer is wrapped in an immutable Tile that implements
 * IMergeable<Tile>. HexBoard<Tile> is equivalent to HexBoard<int> (one value per cell).
 */
export class Tile implements IMergeable<Tile> {
  constructor(readonly value: number) {
    if (!Number.isSafeInteger(value) || value < 2 || (value & (value - 1)) !== 0) {
      throw new RangeError('A tile holds a power of two, 2 or more.');
    }
  }

  canMergeWith(other: Tile): boolean {
    return other.value === this.value;
  }

  mergeWith(other: Tile): Tile {
    if (!this.canMergeWith(other)) throw new RangeError('Only equal tiles merge.');
    return new Tile(this.value * 2);
  }
}
