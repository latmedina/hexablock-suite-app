import type { HexCoord } from '../../geometry/HexCoord';
import { HexGeometry } from '../../geometry/HexGeometry';

/**
 * Composite pattern: a piece is a composition of cells.
 * A leaf is one cell offset; a composite groups children and treats them as one shape.
 * Every shape is immutable: `rotated()` returns a new shape.
 */
export interface IPieceShape {
  /** Offsets relative to the piece anchor (0,0). */
  cells(): readonly HexCoord[];
  /** The same shape turned 60 degrees clockwise around the anchor. */
  rotated(): IPieceShape;
}

/** Leaf: one cell of a piece. */
export class CellShape implements IPieceShape {
  constructor(readonly offset: HexCoord) {
    Object.freeze(this);
  }

  cells(): readonly HexCoord[] {
    return [this.offset];
  }

  rotated(): IPieceShape {
    return new CellShape(HexGeometry.rotate60CW(this.offset));
  }
}

/** Composite: a group of shapes that rotates as one piece. */
export class CompositeShape implements IPieceShape {
  readonly children: readonly IPieceShape[];

  constructor(children: readonly IPieceShape[]) {
    this.children = Object.freeze([...children]);
    Object.freeze(this);
  }

  cells(): readonly HexCoord[] {
    return this.children.flatMap(child => child.cells());
  }

  rotated(): IPieceShape {
    return new CompositeShape(this.children.map(child => child.rotated()));
  }
}

/** Builds a piece from its cell offsets: one leaf per cell. */
export const pieceShape = (cells: readonly HexCoord[]): IPieceShape => new CompositeShape(cells.map(cell => new CellShape(cell)));

/** Turns a shape `turns` times by 60 degrees clockwise. */
export const orient = (shape: IPieceShape, turns: number): IPieceShape => {
  let oriented = shape;
  for (let i = 0; i < turns; i++) oriented = oriented.rotated();
  return oriented;
};

/** Board cells a piece covers after `rotation` clockwise turns at this anchor. */
export const footprint = (shape: IPieceShape, rotation: number, anchor: HexCoord): HexCoord[] =>
  orient(shape, rotation)
    .cells()
    .map(cell => HexGeometry.add(anchor, cell));
