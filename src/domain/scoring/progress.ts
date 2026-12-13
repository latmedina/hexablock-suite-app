import type { IProgressModel, ProgressSnapshot } from './IProgressModel';

/** Endless games (Hexa Lines, Hexa Merge): keep the best score; nothing is ever locked. */
export class HighScoreProgress implements IProgressModel {
  record(current: ProgressSnapshot | undefined, result: ProgressSnapshot): ProgressSnapshot {
    return current === undefined || result.score > current.score ? result : current;
  }

  isUnlocked(): boolean {
    return true;
  }
}

/**
 * Level-based games (Hexa Fit, Hexa Sort): best score and best stars per level are kept
 * separately (a later run can beat one and not the other). Level ids end in their order
 * number ("fit-07", "sort-10"); level n unlocks when level n-1 is completed.
 */
export class LevelProgress implements IProgressModel {
  /** `starRule` rates a won level (Hexa Fit: moves and time); without it a level is just completed. */
  constructor(private readonly starRule?: (state: unknown) => number) {}

  starsOf(state: unknown): number | undefined {
    const stars = this.starRule?.(state);
    return stars === undefined || stars <= 0 ? undefined : stars;
  }

  record(current: ProgressSnapshot | undefined, result: ProgressSnapshot): ProgressSnapshot {
    if (current === undefined) return result;
    const stars = Math.max(current.stars ?? 0, result.stars ?? 0);
    return { ...current, score: Math.max(current.score, result.score), ...(stars > 0 && { stars }) };
  }

  isUnlocked(levelId: string, completed: readonly ProgressSnapshot[]): boolean {
    const order = orderOf(levelId);
    if (order <= 1) return true;
    return completed.some(p => p.levelId !== undefined && orderOf(p.levelId) === order - 1);
  }
}

const orderOf = (levelId: string): number => {
  const match = /(\d+)$/.exec(levelId);
  return match === null ? 1 : Number(match[1]);
};
