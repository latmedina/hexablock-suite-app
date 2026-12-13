import type { IProgressRepository, IVariantCatalog } from '../../ports';
import type { IUseCase } from '../IUseCase';

export interface GameProgressInput {
  readonly gameId: string;
  /** Level ids in play order; empty for endless games. */
  readonly levelIds: readonly string[];
}

export interface LevelStatus {
  readonly levelId: string;
  readonly completed: boolean;
  readonly unlocked: boolean;
  readonly stars?: number;
  readonly bestScore?: number;
}

export interface GameProgress {
  readonly gameId: string;
  /** Best score of an endless game, when one was recorded. */
  readonly highScore?: number;
  readonly levels: readonly LevelStatus[];
  readonly completedLevels: number;
}

/**
 * What the menu and the level grid show (UI-01): the high score of an endless game, and for a
 * level game which levels are completed, their stars, and which are locked. Unlocking is the
 * game's progress model (level n opens when level n-1 is completed).
 */
export class GetGameProgressUseCase implements IUseCase<GameProgressInput, GameProgress> {
  constructor(
    private readonly repository: IProgressRepository,
    private readonly catalog: IVariantCatalog,
  ) {}

  async execute({ gameId, levelIds }: GameProgressInput): Promise<GameProgress> {
    const saved = await this.repository.all(gameId);
    const model = this.catalog.progress(gameId);
    const completed = saved.filter(entry => entry.levelId !== undefined);
    const levels = levelIds.map(levelId => {
      const entry = completed.find(p => p.levelId === levelId);
      return {
        levelId,
        completed: entry !== undefined,
        unlocked: model.isUnlocked(levelId, completed),
        ...(entry?.stars !== undefined && { stars: entry.stars }),
        ...(entry !== undefined && { bestScore: entry.score }),
      };
    });
    const endless = saved.find(entry => entry.levelId === undefined);
    return {
      gameId,
      ...(endless !== undefined && { highScore: endless.score }),
      levels,
      completedLevels: levels.filter(level => level.completed).length,
    };
  }
}
