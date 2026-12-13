import { GameEngine } from '../../engine/GameEngine';
import { UndoHistory } from '../../history/histories';
import type { IVariantFactory, VariantContext } from '../../IVariantFactory';
import { HighScoreProgress } from '../../scoring/progress';
import type { MergeMove, MergeState } from './HexaMergeTypes';
import { HexaMergeRules } from './HexaMergeRules';
import { MergeScoring } from './MergeScoring';
import type { Tile } from './Tile';

/** Abstract Factory for Hexa Merge: radius-2 board, seeded spawns, merge scoring, undo of 1 move. */
export class HexaMergeFactory implements IVariantFactory<Tile, MergeMove, MergeState> {
  readonly gameId = 'hexa-merge';
  readonly progress = new HighScoreProgress();

  constructor(private readonly target = 2048) {}

  createEngine(context: VariantContext): GameEngine<Tile, MergeMove, MergeState> {
    return new GameEngine(new HexaMergeRules(context.seed, this.target), new MergeScoring(), new UndoHistory<MergeState>(1));
  }
}
