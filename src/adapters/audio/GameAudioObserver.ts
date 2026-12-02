import type { SoundId } from '../../application/ports/audio';
import type { GameEvent, IGameObserver } from '../../domain/engine/GameEvent';
import type { AudioFacade } from './AudioFacade';

/** One table for the four games: no `if` on the game id, only on the event type. */
const SOUNDS: Partial<Record<GameEvent['type'], SoundId>> = {
  MoveApplied: 'place',
  LineCleared: 'line',
  TileMerged: 'merge',
  StackMerged: 'stack',
  StackCleared: 'line',
  PieceRotated: 'tap',
  MoveUndone: 'tap',
  MoveRedone: 'tap',
  Victory: 'victory',
  GameOver: 'defeat',
};

/** Higher wins when several events arrive in one turn (a line clear beats the placement click). */
const PRIORITY: readonly SoundId[] = ['victory', 'defeat', 'line', 'stack', 'merge', 'place', 'tap'];

/**
 * Observer: subscribes to the engine and plays at most one sound per turn.
 * Call `flush()` after each move result, or let the UI subscribe per turn.
 */
export class GameAudioObserver implements IGameObserver {
  private pending: SoundId[] = [];

  constructor(private readonly audio: AudioFacade) {}

  onEvent(event: GameEvent): void {
    const sound = SOUNDS[event.type];
    if (sound !== undefined) this.pending.push(sound);
  }

  flush(): SoundId | undefined {
    const best = PRIORITY.find(s => this.pending.includes(s));
    this.pending = [];
    if (best !== undefined) this.audio.play(best);
    return best;
  }
}
