import type { AudioPreferences, IAudioPlayer, IAudioPreferencesStore, SoundId } from '../../application/ports/audio';

const DEFAULTS: AudioPreferences = { musicOn: true, effectsOn: true };

/**
 * Facade over the sound subsystem: the settings screen and the observers only see
 * `load / toggleMusic / toggleEffects / play`, never the player or the storage.
 * Registered once in src/main (single scope = the Singleton the assignment asks for).
 */
export class AudioFacade {
  private prefs: AudioPreferences = DEFAULTS;

  constructor(
    private readonly player: IAudioPlayer,
    private readonly store: IAudioPreferencesStore,
  ) {}

  async load(): Promise<AudioPreferences> {
    this.prefs = (await this.store.load()) ?? DEFAULTS;
    if (this.prefs.musicOn) this.player.startMusic();
    return this.prefs;
  }

  get preferences(): AudioPreferences {
    return this.prefs;
  }

  async toggleMusic(): Promise<AudioPreferences> {
    this.prefs = { ...this.prefs, musicOn: !this.prefs.musicOn };
    if (this.prefs.musicOn) this.player.startMusic();
    else this.player.stopMusic();
    await this.store.save(this.prefs);
    return this.prefs;
  }

  async toggleEffects(): Promise<AudioPreferences> {
    this.prefs = { ...this.prefs, effectsOn: !this.prefs.effectsOn };
    await this.store.save(this.prefs);
    return this.prefs;
  }

  play(sound: SoundId): void {
    if (this.prefs.effectsOn) this.player.play(sound);
  }
}
