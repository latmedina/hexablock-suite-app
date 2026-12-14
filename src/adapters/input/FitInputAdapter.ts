import type { HexCoord } from '../../domain/geometry/HexCoord';
import type { FitState } from '../../domain/variants/hexa-fit/HexaFitTypes';
import { footprint } from '../../domain/variants/hexa-fit/PieceShape';
import { fitPieceColor } from '../presenters/FitCellPresenter';
import {
  IGNORE,
  miniBoard,
  type ControlsView,
  type IInputAdapter,
  type InputResult,
  type ObjectiveView,
  type PlacementPreview,
  type PlayerIntent,
} from './InputAdapter';

/**
 * Hexa Fit: drag or pick a piece from the tray (placed pieces leave an empty slot), rotate it,
 * preview its exact footprint on the board, and drop/press the anchor cell. Pressing a covered
 * cell takes that piece back to the tray.
 */
export class FitInputAdapter implements IInputAdapter {
  controls(state: unknown, selected: number | null): ControlsView {
    const fit = state as FitState;
    return {
      kind: 'tray',
      selected,
      rotatable: true,
      items: fit.pieces.map(piece =>
        fit.placements[piece.id] !== undefined
          ? null
          : miniBoard(
              footprint(piece.shape, fit.orientations[piece.id] ?? 0, { q: 0, r: 0 }).map(coord => ({
                coord,
                visual: { kind: 'fill', color: fitPieceColor(piece.id) },
              })),
            ),
      ),
    };
  }

  objective(state: unknown): ObjectiveView {
    const fit = state as FitState;
    const placed = fit.pieces.filter(piece => fit.placements[piece.id] !== undefined).length;
    return {
      labelKey: 'game.objectivePieces',
      current: placed,
      target: fit.pieces.length,
    };
  }

  preview(state: unknown, selected: number | null, anchor: HexCoord): PlacementPreview | null {
    const fit = state as FitState;
    if (selected === null) return null;
    const piece = fit.pieces[selected];
    if (piece === undefined || fit.placements[piece.id] !== undefined) return null;

    const rotation = fit.orientations[piece.id] ?? 0;
    const absolute = footprint(piece.shape, rotation, anchor);
    const inside = absolute.filter(coord => fit.board.shape.contains(coord));
    const valid = absolute.every(coord => fit.board.shape.contains(coord) && fit.board.isEmpty(coord));
    return {
      cells: inside,
      valid,
      visual: { kind: 'fill', color: fitPieceColor(piece.id) },
    };
  }

  interpret(state: unknown, selected: number | null, intent: PlayerIntent): InputResult {
    const fit = state as FitState;
    const chosen = selected === null ? undefined : fit.pieces[selected];
    const free = chosen !== undefined && fit.placements[chosen.id] === undefined;

    if (intent.type === 'selectItem') {
      const piece = fit.pieces[intent.index];
      if (piece === undefined || fit.placements[piece.id] !== undefined) return IGNORE;
      return { kind: 'select', selected: selected === intent.index ? null : intent.index };
    }
    if (intent.type === 'rotate') {
      return free ? { kind: 'move', move: { type: 'rotate', pieceId: chosen.id }, keepSelection: true } : { kind: 'hint', key: 'input.pickPieceFirst' };
    }
    if (intent.type === 'dropItem') {
      const idx = intent.index ?? selected;
      const piece = idx === null ? undefined : fit.pieces[idx];
      if (piece === undefined || fit.placements[piece.id] !== undefined) return IGNORE;
      return {
        kind: 'move',
        move: { type: 'place', pieceId: piece.id, rotation: fit.orientations[piece.id] ?? 0, anchor: intent.coord },
      };
    }
    if (intent.type === 'pressCell') {
      const owner = fit.board.get(intent.coord);
      if (owner !== undefined) return { kind: 'move', move: { type: 'remove', pieceId: owner } };
      if (!free) return { kind: 'hint', key: 'input.pickPieceFirst' };
      return {
        kind: 'move',
        move: { type: 'place', pieceId: chosen.id, rotation: fit.orientations[chosen.id] ?? 0, anchor: intent.coord },
      };
    }
    return IGNORE;
  }
}
