import type { IAudioPlayer, SoundId } from '../../application/ports/audio';

/** The part of an expo-audio AudioPlayer this class uses (kept local so tests need no native module). */
export interface PlayerHandle {
  play(): void;
  pause(): void;
  seekTo(seconds: number): unknown;
  loop: boolean;
  volume: number;
  remove(): void;
}

export type CreatePlayer = (source: unknown) => PlayerHandle;

/**
 * Real player over expo-audio. Every effect is preloaded once so a sound starts without delay;
 * playing an effect rewinds it first, so quick repeats (several merges) are all heard.
 */
export class NativeAudioPlayer implements IAudioPlayer {
  private readonly effects = new Map<SoundId, PlayerHandle>();
  private readonly music: PlayerHandle;

  constructor(create: CreatePlayer, effects: Readonly<Record<SoundId, unknown>>, music: unknown, musicVolume = 0.4) {
    for (const [id, source] of Object.entries(effects) as [SoundId, unknown][]) this.effects.set(id, create(source));
    this.music = create(music);
    this.music.loop = true;
    this.music.volume = musicVolume;
  }

  play(sound: SoundId): void {
    const player = this.effects.get(sound);
    if (player === undefined) return;
    Promise.resolve(player.seekTo(0)).catch(() => undefined);
    player.play();
  }

  startMusic(): void {
    this.music.play();
  }

  stopMusic(): void {
    this.music.pause();
  }

  dispose(): void {
    for (const player of this.effects.values()) player.remove();
    this.music.remove();
  }
}
