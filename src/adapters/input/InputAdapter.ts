import type { GameId } from '../../domain/IVariantFactory';
import { CustomShape } from '../../domain/board/CustomShape';
import type { BoardCoord, BoardViewModel, CellVisual } from '../presenters/CellVisual';
import type { BoardPlaybackStep } from '../viewmodels/BoardTransition';

/** Six hex slide directions exposed across the Layer 3 -> Layer 4 (UI) boundary. */
export type BoardDirection = 'E' | 'NE' | 'NW' | 'W' | 'SW' | 'SE';

/**
 * A small board drawn outside the main board: a tray piece or the offered stack. It is a full
 * BoardViewModel, so the same BoardRenderer draws it (no second renderer).
 */
export type MiniBoardView = BoardViewModel;

/** Builds a mini board from its cells; the shape is exactly those cells. */
export const miniBoard = (cells: ReadonlyArray<{ readonly coord: BoardCoord; readonly visual: CellVisual }>): MiniBoardView => ({
  shape: new CustomShape(cells.map(cell => cell.coord)),
  cells,
});

/**
 * The controls a game shows under its board. The screen picks a component by `kind`, never by
 * game id, so a 5th game that reuses one of these kinds needs no UI change.
 *
 *  - tray: drag or pick one item, then drop/press a board cell (Hexa Lines; Hexa Fit adds `rotatable`)
 *  - offer: drag or tap a board cell to place the offered item (Hexa Sort)
 *  - directions: swipe on the board or tap a direction button to slide (Hexa Merge)
 */
export type ControlsView =
  | {
      readonly kind: 'tray';
      readonly items: ReadonlyArray<MiniBoardView | null>;
      readonly selected: number | null;
      /** Shows a rotate button for the selected item. */
      readonly rotatable?: boolean;
    }
  | {
      readonly kind: 'offer';
      readonly item: MiniBoardView;
      /** i18n key of a one-line rules reminder shown under the offered item. */
      readonly rulesKey?: string;
    }
  | { readonly kind: 'directions'; readonly directions: readonly BoardDirection[] };

/** Live placement preview over the board while dragging a piece or stack. */
export interface PlacementPreview {
  /** Board cells inside the shape covered by the hovered item. */
  readonly cells: readonly BoardCoord[];
  /** True when placing at the hovered anchor is legal (green border); false otherwise (red border). */
  readonly valid: boolean;
  /** Optional ghost visual drawn inside empty cells when `valid` is true. */
  readonly visual?: CellVisual;
}

/** What the player did, independent of touch, mouse or keyboard. */
export type PlayerIntent =
  | { readonly type: 'selectItem'; readonly index: number }
  | { readonly type: 'pressCell'; readonly coord: BoardCoord }
  | { readonly type: 'dropItem'; readonly index: number | null; readonly coord: BoardCoord }
  | { readonly type: 'direction'; readonly direction: BoardDirection }
  | { readonly type: 'rotate' };

/** How an adapter answers an intent: a move for the engine, a new selection, a hint key, or nothing. */
export type InputResult =
  | { readonly kind: 'move'; readonly move: unknown; readonly keepSelection?: boolean }
  | { readonly kind: 'select'; readonly selected: number | null }
  | { readonly kind: 'hint'; readonly key: string }
  | { readonly kind: 'ignore' };

/** Optional level goal / progress indicator rendered generically in the game HUD. */
export interface ObjectiveView {
  readonly labelKey: string;
  readonly current: number;
  readonly target: number;
}

/**
 * Strategy, one per game (UI-03 / UI-04): turns intents into the variant's move type, computes
 * live drag placement previews, optional objective counters, optional step-by-step playback
 * choreography, and describes its controls. Registered by game id in src/main/variants.ts.
 */
export interface IInputAdapter {
  controls(state: unknown, selected: number | null): ControlsView;
  interpret(state: unknown, selected: number | null, intent: PlayerIntent): InputResult;
  preview?(state: unknown, selected: number | null, anchor: BoardCoord): PlacementPreview | null;
  objective?(state: unknown): ObjectiveView | null;
  playback?(prevState: unknown, nextState: unknown): readonly BoardPlaybackStep[];
}

export class InputAdapterRegistry {
  private readonly adapters = new Map<GameId, IInputAdapter>();

  register(gameId: GameId, adapter: IInputAdapter): this {
    this.adapters.set(gameId, adapter);
    return this;
  }

  get(gameId: GameId): IInputAdapter {
    const adapter = this.adapters.get(gameId);
    if (adapter === undefined) throw new Error(`No input adapter registered for ${gameId}`);
    return adapter;
  }
}

export const IGNORE: InputResult = { kind: 'ignore' };
