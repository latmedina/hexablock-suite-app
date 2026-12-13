import { GameEngine } from '../../engine/GameEngine';
import { UndoRedoHistory } from '../../history/histories';
import type { IVariantFactory, VariantContext } from '../../IVariantFactory';
import { LevelProgress } from '../../scoring/progress';
import { FitLevelBuilder } from './FitLevelBuilder';
import { FitScoring, starsFor } from './FitScoring';
import type { FitMove, FitState, PieceId } from './HexaFitTypes';
import { HexaFitRules } from './HexaFitRules';

/** Abstract Factory for Hexa Fit: figure per level, fit rules, star scoring, unlimited undo/redo, level progress. */
export class HexaFitFactory implements IVariantFactory<PieceId, FitMove, FitState> {
  readonly gameId = 'hexa-fit';
  readonly progress = new LevelProgress(state => starsFor(state as FitState));

  createEngine(context: VariantContext): GameEngine<PieceId, FitMove, FitState> {
    if (context.level === undefined) throw new TypeError('Hexa Fit needs a level in the variant context.');
    const spec = FitLevelBuilder.fromDefinition(context.level);
    return new GameEngine(new HexaFitRules(spec, context.clock), new FitScoring(), new UndoRedoHistory<FitState>());
  }
}
