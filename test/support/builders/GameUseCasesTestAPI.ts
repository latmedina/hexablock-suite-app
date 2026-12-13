import { InMemoryGameSessions } from '../../../src/adapters/repositories/InMemoryGameSessions';
import { ApplicationError } from '../../../src/application/ApplicationError';
import type { GameSnapshot } from '../../../src/application/game/GameSnapshot';
import {
  ApplyMoveUseCase,
  RedoMoveUseCase,
  StartGameUseCase,
  UndoMoveUseCase,
  type ApplyMoveOutput,
  type StartGameInput,
} from '../../../src/application/use-cases/game/GameUseCases';
import { UndoRedoHistory } from '../../../src/domain/history';
import { VariantRegistry } from '../../../src/main/VariantRegistry';
import {
  FakeFactory,
  type FakeMove,
  type FakeState,
} from '../../doubles/FakeVariant';

const fixedClock = { now: () => 1000 };

/**
 * Layer 2 — Testing API (Fluent Builder) for generic Game Use Cases.
 * Confines structural coupling (registry, session store, use cases, error capture, assertions).
 */
export class GameUseCasesTestAPI {
  private startSut!: StartGameUseCase;
  private applySut!: ApplyMoveUseCase;
  private undoSut!: UndoMoveUseCase;
  private redoSut!: RedoMoveUseCase;
  private sessionId = '';
  private lastSnapshot?: GameSnapshot;
  private lastUndoSnapshot?: GameSnapshot;
  private lastRedoSnapshot?: GameSnapshot;
  private lastMoveOutput?: ApplyMoveOutput;
  private lastError?: unknown;

  constructor() {
    this.wire(new FakeFactory());
  }

  private wire(factory: FakeFactory): void {
    const catalog = new VariantRegistry().register(factory);
    const sessions = new InMemoryGameSessions();
    let counter = 0;
    this.startSut = new StartGameUseCase(catalog, sessions, fixedClock, {
      next: () => `id-${counter++}`,
    });
    this.applySut = new ApplyMoveUseCase(sessions);
    this.undoSut = new UndoMoveUseCase(sessions);
    this.redoSut = new RedoMoveUseCase(sessions);
  }

  givenUndoRedoVariant(): this {
    this.wire(new FakeFactory('fake-game', () => new UndoRedoHistory<FakeState>()));
    return this;
  }

  async givenStartedSession(input: StartGameInput): Promise<this> {
    const snapshot = await this.startSut.execute(input);
    this.sessionId = snapshot.sessionId;
    this.lastSnapshot = snapshot;
    return this;
  }

  async givenMoveApplied(move: FakeMove): Promise<this> {
    this.lastMoveOutput = await this.applySut.execute({
      sessionId: this.sessionId,
      move,
    });
    return this;
  }

  async whenStartingGame(input: StartGameInput): Promise<this> {
    this.lastSnapshot = undefined;
    this.lastError = undefined;
    try {
      this.lastSnapshot = await this.startSut.execute(input);
      this.sessionId = this.lastSnapshot.sessionId;
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  async whenApplyingMove(move: FakeMove, sessionIdOverride?: string): Promise<this> {
    this.lastMoveOutput = undefined;
    this.lastError = undefined;
    try {
      this.lastMoveOutput = await this.applySut.execute({
        sessionId: sessionIdOverride ?? this.sessionId,
        move,
      });
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  async whenUndoing(): Promise<this> {
    this.lastUndoSnapshot = undefined;
    this.lastError = undefined;
    try {
      this.lastUndoSnapshot = await this.undoSut.execute({
        sessionId: this.sessionId,
      });
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  async whenUndoingAndRedoing(): Promise<this> {
    this.lastError = undefined;
    try {
      this.lastUndoSnapshot = await this.undoSut.execute({
        sessionId: this.sessionId,
      });
      this.lastRedoSnapshot = await this.redoSut.execute({
        sessionId: this.sessionId,
      });
    } catch (error: unknown) {
      this.lastError = error;
    }
    return this;
  }

  thenStartedSessionShouldMatch(expected: {
    readonly sessionId: string;
    readonly outcome: string;
    readonly score: number;
    readonly supportsUndo: boolean;
  }): this {
    expect(this.lastError).toBeUndefined();
    expect(this.lastSnapshot?.sessionId).toBe(expected.sessionId);
    expect(this.lastSnapshot?.outcome).toBe(expected.outcome);
    expect(this.lastSnapshot?.score).toBe(expected.score);
    expect(this.lastSnapshot?.supportsUndo).toBe(expected.supportsUndo);
    return this;
  }

  thenMoveShouldSucceedWith(points: number, totalScore: number): this {
    expect(this.lastError).toBeUndefined();
    expect(this.lastMoveOutput?.ok).toBe(true);
    if (this.lastMoveOutput?.ok) {
      expect(this.lastMoveOutput.points).toBe(points);
      expect(this.lastMoveOutput.snapshot.score).toBe(totalScore);
    }
    return this;
  }

  thenMoveShouldBeRejectedWith(reason: string, unchangedScore: number): this {
    expect(this.lastError).toBeUndefined();
    expect(this.lastMoveOutput?.ok).toBe(false);
    if (this.lastMoveOutput && !this.lastMoveOutput.ok) {
      expect(this.lastMoveOutput.reason).toBe(reason);
      expect(this.lastMoveOutput.snapshot.score).toBe(unchangedScore);
    }
    return this;
  }

  thenUndoAndRedoShouldRestoreScore(
    undoneScore: number,
    redoneScore: number,
  ): this {
    expect(this.lastError).toBeUndefined();
    expect(this.lastUndoSnapshot?.score).toBe(undoneScore);
    expect(this.lastUndoSnapshot?.canRedo).toBe(true);
    expect(this.lastRedoSnapshot?.score).toBe(redoneScore);
    expect(this.lastRedoSnapshot?.canRedo).toBe(false);
    return this;
  }

  thenItShouldFailWithAppCode(code: string): this {
    expect(this.lastError).toBeInstanceOf(ApplicationError);
    expect((this.lastError as ApplicationError).code).toBe(code);
    return this;
  }
}
