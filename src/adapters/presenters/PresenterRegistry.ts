import type { GameSnapshot } from '../../application/game/GameSnapshot';
import type { GameId } from '../../domain/IVariantFactory';
import type { GameState } from '../../domain/engine/GameState';
import { toBoardViewModel, type BoardViewModel, type ICellPresenter } from './CellVisual';

/**
 * One presenter per game id (registered in src/main/variants.ts). The game screen calls
 * `view(snapshot)` and hands the result to the BoardRenderer: no `if` on the game id anywhere.
 */
export class PresenterRegistry {
  private readonly presenters = new Map<GameId, ICellPresenter<unknown>>();

  register(gameId: GameId, presenter: ICellPresenter<unknown>): this {
    this.presenters.set(gameId, presenter);
    return this;
  }

  view(snapshot: GameSnapshot): BoardViewModel {
    const presenter = this.presenters.get(snapshot.gameId);
    if (presenter === undefined) throw new Error(`No cell presenter registered for ${snapshot.gameId}`);
    return toBoardViewModel((snapshot.state as GameState<unknown>).board, presenter);
  }
}
