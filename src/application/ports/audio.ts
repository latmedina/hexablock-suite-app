/** Ports for sound (AUD-01). Expo implementation lives in src/infrastructure/audio. */

export type SoundId = 'place' | 'line' | 'merge' | 'stack' | 'invalid' | 'victory' | 'defeat' | 'tap';

export interface IAudioPlayer {
  play(sound: SoundId): void;
  startMusic(): void;
  stopMusic(): void;
}

export interface AudioPreferences {
  readonly musicOn: boolean;
  readonly effectsOn: boolean;
}

export interface IAudioPreferencesStore {
  load(): Promise<AudioPreferences | undefined>;
  save(preferences: AudioPreferences): Promise<void>;
}
