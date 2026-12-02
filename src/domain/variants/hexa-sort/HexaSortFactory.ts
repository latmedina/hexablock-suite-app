import type { IVariantFactory, VariantContext } from '../../IVariantFactory';
import { GameEngine } from '../../engine/GameEngine';
import { NoHistory } from '../../history/histories';
import type {
  IProgressModel,
  ProgressSnapshot,
} from '../../scoring/IProgressModel';
import type { ColorStack } from './ColorStack';
import { HexaSortLevelBuilder } from './HexaSortLevelBuilder';
import { HexaSortRules } from './HexaSortRules';
import type { HexaSortMove, HexaSortState } from './HexaSortTypes';
import { SortScoring } from './SortScoring';

const orderOf = (levelId: string): number => {
  const match = /(\d+)$/.exec(levelId);
  return match === null ? 1 : Number(match[1]);
};

/**
 * Local level-based progress model matching LevelProgress from PR #55.
 * Replaced by shared `LevelProgress` in `src/domain/scoring/progress.ts` once PR #55 merges.
 */
class SortLevelProgress implements IProgressModel {
  record(
    current: ProgressSnapshot | undefined,
    result: ProgressSnapshot,
  ): ProgressSnapshot {
    if (current === undefined) return result;
    const stars = Math.max(current.stars ?? 0, result.stars ?? 0);
    return {
      ...current,
      score: Math.max(current.score, result.score),
      ...(stars > 0 && { stars }),
    };
  }

  isUnlocked(
    levelId: string,
    completed: readonly ProgressSnapshot[],
  ): boolean {
    const order = orderOf(levelId);
    if (order <= 1) return true;
    return completed.some(
      (entry) => entry.levelId !== undefined && orderOf(entry.levelId) === order - 1,
    );
  }
}

/**
 * Abstract Factory for Hexa Sort:
 * radius-2 board (or validated level spec), FIFO cascade rules, depth-multiplied scoring,
 * NoHistory (no undo), and level progress model.
 */
export class HexaSortFactory
  implements IVariantFactory<ColorStack, HexaSortMove, HexaSortState>
{
  readonly gameId = 'hexa-sort';
  readonly progress: IProgressModel = new SortLevelProgress();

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
