import type { IAudioPlayer, SoundId } from '../../application/ports/audio';

/** Null Object player for tests, web preview and devices without sound. */
export class SilentAudioPlayer implements IAudioPlayer {
  readonly played: SoundId[] = [];
  musicPlaying = false;

  play(sound: SoundId): void {
    this.played.push(sound);
  }

  startMusic(): void {
    this.musicPlaying = true;
  }

  stopMusic(): void {
    this.musicPlaying = false;
  }
}
