import { GameEngine } from '../../engine/GameEngine';
import { NoHistory } from '../../history/histories';
import type { IVariantFactory, VariantContext } from '../../IVariantFactory';
import { HighScoreProgress } from '../../scoring/progress';
import type { Color, LinesMove, LinesState } from './HexaLinesTypes';
import { HexaLinesRules } from './HexaLinesRules';
import { LineClearScoring } from './LineClearScoring';

/** Abstract Factory for Hexa Lines: radius-4 board, seeded tray, line scoring, no undo, high score. */
export class HexaLinesFactory implements IVariantFactory<Color, LinesMove, LinesState> {
  readonly gameId = 'hexa-lines';
  readonly progress = new HighScoreProgress();

  createEngine(context: VariantContext): GameEngine<Color, LinesMove, LinesState> {
    return new GameEngine(new HexaLinesRules(context.seed), new LineClearScoring(), new NoHistory<LinesState>());
  }
}
