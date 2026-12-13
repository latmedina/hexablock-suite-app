import type { AudioPreferences, IAudioPreferencesStore } from '../../application/ports/audio';

/** The part of AsyncStorage this store uses. */
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

const KEY = 'hexablock.audio.v1';

/** Keeps music/effects on or off between launches. A broken value falls back to the defaults. */
export class StoredAudioPreferences implements IAudioPreferencesStore {
  constructor(private readonly storage: KeyValueStore) {}

  async load(): Promise<AudioPreferences | undefined> {
    const raw = await this.storage.getItem(KEY);
    if (raw === null) return undefined;
    try {
      const value: unknown = JSON.parse(raw);
      if (typeof value === 'object' && value !== null && 'musicOn' in value && 'effectsOn' in value) {
        const { musicOn, effectsOn } = value as Record<string, unknown>;
        if (typeof musicOn === 'boolean' && typeof effectsOn === 'boolean') return { musicOn, effectsOn };
      }
    } catch {
      // fall through to defaults
    }
    return undefined;
  }

  async save(preferences: AudioPreferences): Promise<void> {
    await this.storage.setItem(KEY, JSON.stringify(preferences));
  }
}
