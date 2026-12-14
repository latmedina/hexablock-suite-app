import type { GameProgress } from '../../../src/application/use-cases/progress/GetGameProgressUseCase';
import type { GameId } from '../../../src/domain/IVariantFactory';
import type { ProgressSnapshot } from '../../../src/domain/scoring/IProgressModel';
import type { FitLevelSpec } from '../../../src/domain/variants/hexa-fit/HexaFitTypes';
import { createContainer, type Container } from '../../../src/main/container';
import type { EndlessPlayScenario } from '../mothers/GameProgressMother';

const quietLogger = { info: () => undefined, error: () => undefined };

/**
 * Layer 2 — Testing API (Fluent Builder) for RecordGameResultUseCase & GetGameProgressUseCase.
 * Confines container wiring, level replay loops, session tracking, and Jest assertions.
 */
export class GameProgressUseCasesTestAPI {
  private readonly container: Container = createContainer({
    clock: { now: () => 0 },
    logger: quietLogger,
  });
  private activeSessionId?: string;
  private lastRecorded?: ProgressSnapshot;
  private lastProgress?: GameProgress;
  private lastMoveScore = 0;

  async givenSavedHighScore(gameId: GameId, score: number): Promise<this> {
    await this.container.saveProgress.execute({ gameId, score });
    return this;
  }

  async givenStartedFitLevel(levelId: string): Promise<this> {
    const level = await this.container.levels.get('hexa-fit', levelId);
    if (level === undefined) {
      throw new Error(`${levelId} should be bundled`);
    }
    const game = await this.container.startGame.execute({ gameId: 'hexa-fit', level });
    this.activeSessionId = game.sessionId;
    return this;
  }

  async givenEndlessGameWithOneMove(scenario: EndlessPlayScenario): Promise<this> {
    const game = await this.container.startGame.execute({
      gameId: scenario.gameId,
      seed: scenario.seed,
    });
    const out = await this.container.applyMove.execute({
      sessionId: game.sessionId,
      move: { pieceIndex: scenario.pieceIndex, anchor: scenario.anchor },
    });
    this.activeSessionId = game.sessionId;
    this.lastMoveScore = out.snapshot.score;
    return this;
  }

  async whenLoadingProgress(
    gameId: GameId,
    levelIds: readonly string[],
  ): Promise<this> {
    this.lastProgress = await this.container.getProgress.execute({
      gameId,
      levelIds,
    });
    return this;
  }

  async whenWinningAndRecordingFitLevel(
    levelId: string,
    allLevelIds: readonly string[],
  ): Promise<this> {
    const level = await this.container.levels.get('hexa-fit', levelId);
    if (level === undefined) {
      throw new Error(`${levelId} should be bundled`);
    }
    const game = await this.container.startGame.execute({ gameId: 'hexa-fit', level });
    for (const step of (level.spec as FitLevelSpec).solution) {
      await this.container.applyMove.execute({
        sessionId: game.sessionId,
        move: { type: 'place', ...step },
      });
    }
    this.lastRecorded = await this.container.recordResult.execute({
      sessionId: game.sessionId,
    });
    this.lastProgress = await this.container.getProgress.execute({
      gameId: 'hexa-fit',
      levelIds: allLevelIds,
    });
    return this;
  }

  async whenRecordingActiveSessionAndLoadingProgress(
    gameId: GameId,
    levelIds: readonly string[],
  ): Promise<this> {
    if (this.activeSessionId === undefined) {
      throw new Error('No active session started in GameProgressUseCasesTestAPI');
    }
    this.lastRecorded = await this.container.recordResult.execute({
      sessionId: this.activeSessionId,
    });
    this.lastProgress = await this.container.getProgress.execute({
      gameId,
      levelIds,
    });
    return this;
  }

  thenOnlyLevelsShouldBeUnlocked(expectedUnlockedIds: readonly string[]): this {
    expect(this.lastProgress).toBeDefined();
    expect(this.lastProgress!.completedLevels).toBe(0);
    expect(
      this.lastProgress!.levels
        .filter(level => level.unlocked)
        .map(level => level.levelId),
    ).toEqual(expectedUnlockedIds);
    return this;
  }

  thenFitLevelShouldBeCompletedWithStarsAndUnlockNext(
    levelId: string,
    stars: number,
    nextLevelId: string,
  ): this {
    expect(this.lastRecorded).toMatchObject({
      gameId: 'hexa-fit',
      levelId,
      stars,
    });
    expect(this.lastProgress).toBeDefined();
    expect(this.lastProgress!.levels.at(0)).toMatchObject({
      levelId,
      completed: true,
      stars,
    });
    expect(this.lastProgress!.levels.at(1)).toMatchObject({
      levelId: nextLevelId,
      unlocked: true,
      completed: false,
    });
    expect(this.lastProgress!.levels.at(2)?.unlocked).toBe(false);
    return this;
  }

  thenNothingShouldHaveBeenRecorded(): this {
    expect(this.lastRecorded).toBeUndefined();
    expect(this.lastProgress?.completedLevels).toBe(0);
    return this;
  }

  thenEndlessHighScoreShouldRemain(expectedHighScore: number): this {
    expect(this.lastProgress?.highScore).toBe(expectedHighScore);
    expect(this.lastProgress?.levels).toEqual([]);
    return this;
  }

  thenEndlessHighScoreShouldMatchLastMove(): this {
    expect(this.lastMoveScore).toBeGreaterThan(0);
    expect(this.lastProgress?.highScore).toBe(this.lastMoveScore);
    return this;
  }
}
