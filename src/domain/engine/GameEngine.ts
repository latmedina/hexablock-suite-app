import type { IScoringPolicy } from '../scoring/IScoringPolicy';
import type { IHistoryPolicy } from '../history/IHistoryPolicy';
import { NoHistory } from '../history/histories';
import type { GameEvent, IGameObserver } from './GameEvent';
import type { GameOutcome, GameState } from './GameState';
import type { EngineCapabilities, IGameEngine } from './IGameEngine';
import type { IGameRules } from './IGameRules';
import { TurnTemplate } from './TurnTemplate';

/**
 * The single generic engine shared by the four variants.
 *
 * - Strategy: rules, scoring and history are injected; the engine has no `if` on the variant.
 * - Template Method: the turn order comes from TurnTemplate.
 * - Observer: UI, audio and analytics subscribe to domain events.
 *
 * It imports nothing from React, storage or network (Clean Architecture, layer 1).
 */
export class GameEngine<TCell, TMove, TState extends GameState<TCell>>
  extends TurnTemplate<TMove, TState>
  implements IGameEngine<TMove, TState>
{
  private snapshot: TState;
  private readonly observers = new Set<IGameObserver>();

  constructor(
    private readonly rules: IGameRules<TCell, TMove, TState>,
    private readonly scoring: IScoringPolicy<TState>,
    private readonly history: IHistoryPolicy<TState> = new NoHistory<TState>(),
  ) {
    super();
    this.snapshot = rules.initialState();
  }

  get state(): TState {
    return this.snapshot;
  }

  get outcome(): GameOutcome {
    return this.snapshot.outcome;
  }

  start(): void {
    this.snapshot = this.rules.initialState();
    this.history.clear();
    this.publish([{ type: 'GameStarted' }]);
  }

  capabilities(): EngineCapabilities {
    const undo = this.history.supportsUndo
      ? { canUndo: () => this.history.canUndo(), undo: () => this.restore(this.history.undo(), 'MoveUndone') }
      : undefined;
    const redo = this.history.supportsRedo
      ? { canRedo: () => this.history.canRedo(), redo: () => this.restore(this.history.redo(), 'MoveRedone') }
      : undefined;
    return { ...(undo && { undo }), ...(redo && { redo }) };
  }

  subscribe(observer: IGameObserver): () => void {
    this.observers.add(observer);
    return () => {
      this.observers.delete(observer);
    };
  }

  protected current(): TState {
    return this.snapshot;
  }

  protected check(state: TState, move: TMove): string | null {
    if (state.outcome !== 'playing') return 'move.gameFinished';
    return this.rules.validate(state, move);
  }

  protected applyMove(state: TState, move: TMove): TState {
    return this.rules.apply(state, move);
  }

  protected resolveBoard(state: TState): { state: TState; events: readonly GameEvent[] } {
    return this.rules.resolve(state);
  }

  protected scorePoints(before: TState, after: TState, events: readonly GameEvent[]): number {
    return this.scoring.score(before, after, events);
  }

  protected evaluate(state: TState, points: number): TState {
    // Spread copy keeps the variant's own fields and overrides only the shared ones.
    const scored: TState = { ...state, score: state.score + points };
    return { ...scored, outcome: this.rules.outcome(scored) };
  }

  protected commit(before: TState, after: TState): void {
    this.history.record(before, after);
    this.snapshot = after;
  }

  protected turnEvents(after: TState, points: number): readonly GameEvent[] {
    const events: GameEvent[] = [{ type: 'MoveApplied' }];
    if (points !== 0) events.push({ type: 'ScoreChanged', score: after.score, points });
    if (after.outcome === 'victory') events.push({ type: 'Victory' });
    if (after.outcome === 'defeat') events.push({ type: 'GameOver' });
    return events;
  }

  protected publish(events: readonly GameEvent[]): void {
    for (const event of events) for (const observer of this.observers) observer.onEvent(event);
  }

  private restore(state: TState | undefined, type: 'MoveUndone' | 'MoveRedone'): void {
    if (state === undefined) return;
    this.snapshot = state;
    this.publish([{ type }]);
  }
}
