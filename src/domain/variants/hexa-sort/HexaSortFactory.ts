import type { IVariantFactory, VariantContext } from '../../IVariantFactory';
import { GameEngine } from '../../engine/GameEngine';
import { NoHistory } from '../../history/histories';
import type { IProgressModel } from '../../scoring/IProgressModel';
import { LevelProgress } from '../../scoring/progress';
import type { ColorStack } from './ColorStack';
import { HexaSortLevelBuilder } from './HexaSortLevelBuilder';
import { HexaSortRules } from './HexaSortRules';
import type { HexaSortMove, HexaSortState } from './HexaSortTypes';
import { SortScoring } from './SortScoring';

/**
 * Abstract Factory for Hexa Sort:
 * radius-2 board (or validated level spec), FIFO cascade rules, depth-multiplied scoring,
 * NoHistory (no undo), and shared LevelProgress model.
 */
export class HexaSortFactory
  implements IVariantFactory<ColorStack, HexaSortMove, HexaSortState>
{
  readonly gameId = 'hexa-sort';
  readonly progress: IProgressModel = new LevelProgress();

  private readonly levelBuilder = new HexaSortLevelBuilder();

  createEngine(
    context: VariantContext,
  ): GameEngine<ColorStack, HexaSortMove, HexaSortState> {
    const spec =
      context.level !== undefined
        ? this.levelBuilder.build(context.level)
        : undefined;

    return new GameEngine(
      new HexaSortRules({ spec, seed: context.seed }),
      new SortScoring(),
      new NoHistory<HexaSortState>(),
    );
  }
}
