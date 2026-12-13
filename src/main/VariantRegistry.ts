import { ApplicationError } from '../application/ApplicationError';
import type { AnyEngine, IVariantCatalog } from '../application/ports';
import type { IProgressModel } from '../domain/scoring/IProgressModel';
import type { GameState } from '../domain/engine/GameState';
import type { GameId, IVariantFactory, VariantContext } from '../domain/IVariantFactory';

/**
 * Registry of variant factories (Abstract Factory + Registry). Adding a 5th game is one
 * `.register(new HexaFillFactory())` line in src/main/variants.ts; nothing else changes (OCP).
 *
 * Type erasure happens once, here: each factory keeps its precise types, and the engine it
 * builds is handed to the use cases as `IGameEngine<unknown, GameState<unknown>>`. Moves reach
 * it from the gesture adapter registered under the same game id, which builds that game's TMove.
 */
export class VariantRegistry implements IVariantCatalog {
  private readonly factories = new Map<GameId, (context: VariantContext) => AnyEngine>();
  private readonly models = new Map<GameId, IProgressModel>();

  register<TCell, TMove, TState extends GameState<TCell>>(factory: IVariantFactory<TCell, TMove, TState>): this {
    if (this.factories.has(factory.gameId)) throw new ApplicationError('game.duplicated');
    this.factories.set(factory.gameId, context => factory.createEngine(context));
    this.models.set(factory.gameId, factory.progress);
    return this;
  }

  ids(): readonly GameId[] {
    return [...this.factories.keys()];
  }

  has(gameId: GameId): boolean {
    return this.factories.has(gameId);
  }

  progress(gameId: GameId): IProgressModel {
    const model = this.models.get(gameId);
    if (model === undefined) throw new ApplicationError('game.unknown');
    return model;
  }

  create(gameId: GameId, context: VariantContext): AnyEngine {
    const build = this.factories.get(gameId);
    if (build === undefined) throw new ApplicationError('game.unknown');
    return build(context);
  }
}
