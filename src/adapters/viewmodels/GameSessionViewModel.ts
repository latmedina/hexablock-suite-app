import type { GameSnapshot } from '../../application/game/GameSnapshot';
import type {
  ApplyMoveInput,
  ApplyMoveOutput,
  SessionInput,
  StartGameInput,
} from '../../application/use-cases/game/GameUseCases';
import type { IUseCase } from '../../application/use-cases/IUseCase';
import type { GameEvent } from '../../domain/engine/GameEvent';
import type { GameOutcome } from '../../domain/engine/GameState';
import type { GameId } from '../../domain/IVariantFactory';
import type { ControlsView, InputAdapterRegistry, PlayerIntent } from '../input/InputAdapter';
import type { BoardViewModel } from '../presenters/CellVisual';

/** The four game use cases, already wrapped by the aspects in src/main/container.ts. */
export interface GameSessionUseCases {
  readonly startGame: IUseCase<StartGameInput, GameSnapshot>;
  readonly applyMove: IUseCase<ApplyMoveInput, ApplyMoveOutput>;
  readonly undoMove: IUseCase<SessionInput, GameSnapshot>;
  readonly redoMove: IUseCase<SessionInput, GameSnapshot>;
  /** Saves the result locally (DATA-01); called when a game ends and when an endless game is left. */
  readonly recordResult?: IUseCase<SessionInput, unknown>;
}

/** Receives every event of an applied move, undo or redo: the audio observer listens here. */
export type GameEventSink = (events: readonly GameEvent[]) => void;

/** Anything that turns a snapshot into the renderer's view model (the PresenterRegistry). */
export interface BoardPresenter {
  view(snapshot: GameSnapshot): BoardViewModel;
}

/** Everything the game screen draws. Plain data: no game logic, no game id checks needed. */
export interface GameScreenView {
  readonly gameId: GameId;
  readonly levelId?: string;
  readonly board: BoardViewModel;
  readonly controls: ControlsView;
  readonly score: number;
  readonly outcome: GameOutcome;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /** Whether the undo / redo buttons exist at all for this game. */
  readonly supportsUndo: boolean;
  readonly supportsRedo: boolean;
  /** i18n key of the last rejected move or input hint ('move.pieceDoesNotFit'), or null. */
  readonly hintKey: string | null;
  /** Points of the last applied move and its event types, for toasts and sounds. */
  readonly lastPoints: number;
  readonly lastEvents: readonly GameEvent['type'][];
  /** Becomes true once the game reports TargetReached (Merge 2048) and stays true. */
  readonly targetReached: boolean;
}

type Listener = (view: GameScreenView) => void;

/**
 * ViewModel of the one game screen (UI-04). It owns the session id, the current selection
 * and the last message, and talks to the game only through the use cases, the board presenter
 * and the input adapter of the current game id. Framework-free: React subscribes from src/ui.
 */
export class GameSessionViewModel {
  private snapshot: GameSnapshot | null = null;
  private startInput: StartGameInput | null = null;
  private selected: number | null = null;
  private hintKey: string | null = null;
  private lastPoints = 0;
  private lastEvents: readonly GameEvent['type'][] = [];
  private targetReached = false;
  private current: GameScreenView | null = null;
  private busy = false;
  private left = false;
  private readonly listeners = new Set<Listener>();

  constructor(
    private readonly useCases: GameSessionUseCases,
    private readonly board: BoardPresenter,
    private readonly inputs: InputAdapterRegistry,
    private readonly onEvents?: GameEventSink,
  ) {}

  /** Latest view, or null before `start`. */
  get view(): GameScreenView | null {
    return this.current;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async start(input: StartGameInput): Promise<void> {
    this.startInput = input;
    await this.run(async () => {
      this.reset();
      this.snapshot = await this.useCases.startGame.execute(input);
    });
  }

  /** Same game and level again. A game started without a seed gets a fresh one from the clock. */
  async restart(): Promise<void> {
    await this.leave();
    if (this.startInput !== null) await this.start(this.startInput);
  }

  /**
   * Call when the screen closes: an endless game still in play keeps its score as a high-score
   * candidate. A finished game was already recorded when it ended.
   */
  async leave(): Promise<void> {
    if (this.left) return;
    this.left = true;
    const snapshot = this.snapshot;
    if (snapshot === null || snapshot.outcome !== 'playing' || snapshot.levelId !== undefined) return;
    await this.record(snapshot.sessionId);
  }

  async dispatch(intent: PlayerIntent): Promise<void> {
    const snapshot = this.snapshot;
    if (snapshot === null || snapshot.outcome !== 'playing') return;
    await this.run(async () => {
      const result = this.inputs.get(snapshot.gameId).interpret(snapshot.state, this.selected, intent);
      if (result.kind === 'ignore') return;
      if (result.kind === 'select') {
        this.selected = result.selected;
        this.hintKey = null;
        return;
      }
      if (result.kind === 'hint') {
        this.hintKey = result.key;
        return;
      }
      const out = await this.useCases.applyMove.execute({ sessionId: snapshot.sessionId, move: result.move });
      this.snapshot = out.snapshot;
      if (out.ok) this.onEvents?.(out.events);
      if (out.ok && out.snapshot.outcome !== 'playing') await this.record(out.snapshot.sessionId);
      if (out.ok) {
        if (result.keepSelection !== true) this.selected = null;
        this.hintKey = null;
        this.lastPoints = out.points;
        this.lastEvents = out.events.map(event => event.type);
        if (out.events.some(event => event.type === 'TargetReached')) this.targetReached = true;
      } else {
        this.hintKey = out.reason;
        this.lastPoints = 0;
        this.lastEvents = [];
      }
    });
  }

  async undo(): Promise<void> {
    if (this.snapshot?.canUndo) await this.step(this.useCases.undoMove, 'MoveUndone');
  }

  async redo(): Promise<void> {
    if (this.snapshot?.canRedo) await this.step(this.useCases.redoMove, 'MoveRedone');
  }

  private async step(useCase: IUseCase<SessionInput, GameSnapshot>, event: 'MoveUndone' | 'MoveRedone'): Promise<void> {
    const sessionId = this.snapshot?.sessionId;
    if (sessionId === undefined) return;
    await this.run(async () => {
      this.snapshot = await useCase.execute({ sessionId });
      this.selected = null;
      this.hintKey = null;
      this.lastPoints = 0;
      this.lastEvents = [event];
      this.onEvents?.([{ type: event }]);
    });
  }

  /** Progress is best effort: a storage failure must never break the game screen. */
  private async record(sessionId: string): Promise<void> {
    try {
      await this.useCases.recordResult?.execute({ sessionId });
    } catch {
      // already logged by the aspects around the use case
    }
  }

  private reset(): void {
    this.left = false;
    this.selected = null;
    this.hintKey = null;
    this.lastPoints = 0;
    this.lastEvents = [];
    this.targetReached = false;
  }

  /** One action at a time: a second tap while a move is running is dropped, not queued. */
  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await action();
    } finally {
      this.busy = false;
    }
    this.publish();
  }

  private publish(): void {
    const snapshot = this.snapshot;
    if (snapshot === null) return;
    this.current = {
      gameId: snapshot.gameId,
      ...(snapshot.levelId !== undefined && { levelId: snapshot.levelId }),
      board: this.board.view(snapshot),
      controls: this.inputs.get(snapshot.gameId).controls(snapshot.state, this.selected),
      score: snapshot.score,
      outcome: snapshot.outcome,
      canUndo: snapshot.canUndo,
      canRedo: snapshot.canRedo,
      supportsUndo: snapshot.supportsUndo,
      supportsRedo: snapshot.supportsRedo,
      hintKey: this.hintKey,
      lastPoints: this.lastPoints,
      lastEvents: this.lastEvents,
      targetReached: this.targetReached,
    };
    for (const listener of this.listeners) listener(this.current);
  }
}
