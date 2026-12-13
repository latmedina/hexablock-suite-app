import type { GameEngine } from './engine/GameEngine';
import type { GameState } from './engine/GameState';
import type { IClock } from './time/IClock';
import type { IProgressModel } from './scoring/IProgressModel';

export type GameId = 'hexa-lines' | 'hexa-fit' | 'hexa-sort' | 'hexa-merge' | (string & {});

/** Common level envelope shared by every level-based variant (assignment 5.2). */
export interface LevelDefinition<TSpec> {
  readonly gameId: GameId;
  readonly levelId: string;
  readonly order: number;
  readonly version: number;
  readonly spec: TSpec;
}

/** Everything a factory may need to build one game; nothing about React or storage. */
export interface VariantContext {
  readonly seed: number;
  /** Present for Hexa Fit and Hexa Sort. The factory validates and narrows the spec. */
  readonly level?: LevelDefinition<unknown>;
  readonly clock: IClock;
}

/**
 * Abstract Factory: one per variant (HexaLinesFactory, HexaFitFactory, ...).
 * It assembles a coherent family — board shape, rules, piece source, scoring and
 * history policy — into the shared GameEngine.
 *
 * Adding a 5th variant = a new factory + one entry in src/main/variants.ts.
 */
export interface IVariantFactory<TCell, TMove, TState extends GameState<TCell>> {
  readonly gameId: GameId;
  readonly progress: IProgressModel;
  createEngine(context: VariantContext): GameEngine<TCell, TMove, TState>;
}
