import { NativeAudioPlayer, type PlayerHandle } from '../../../src/infrastructure/audio/NativeAudioPlayer';
import { StoredAudioPreferences } from '../../../src/infrastructure/audio/StoredAudioPreferences';

class FakeHandle implements PlayerHandle {
  loop = false;
  volume = 1;
  readonly calls: string[] = [];
  constructor(readonly source: unknown) {}
  play() {
    this.calls.push('play');
  }
  pause() {
    this.calls.push('pause');
  }
  seekTo(s: number) {
    this.calls.push(`seek:${s}`);
    return Promise.resolve();
  }
  remove() {
    this.calls.push('remove');
  }
}

const effects = { tap: 1, place: 2, line: 3, merge: 4, stack: 5, invalid: 6, victory: 7, defeat: 8 };
const build = () => {
  const handles: FakeHandle[] = [];
  const player = new NativeAudioPlayer(src => {
    const h = new FakeHandle(src);
    handles.push(h);
    return h;
  }, effects, 99);
  const of = (src: unknown) => handles.find(h => h.source === src)!;
  return { player, handles, of };
};

class MemoryKV {
  data = new Map<string, string>();
  async getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  async setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

describe('native audio player and stored preferences', () => {
  it('should_preload_every_effect_and_a_looping_music_track_when_created', () => {
    // Arrange / Act
    const { handles, of } = build();

    // Assert
    expect(handles).toHaveLength(9);
    expect(of(99).loop).toBe(true);
    expect(of(99).volume).toBe(0.4);
  });

  it('should_rewind_then_play_when_an_effect_is_played_twice', () => {
    // Arrange
    const { player, of } = build();

    // Act
    player.play('merge');
    player.play('merge');

    // Assert
    expect(of(4).calls).toEqual(['seek:0', 'play', 'seek:0', 'play']);
  });

  it('should_pause_music_and_release_players_when_stopped_and_disposed', () => {
    // Arrange
    const { player, handles, of } = build();

    // Act
    player.startMusic();
    player.stopMusic();
    player.dispose();

    // Assert
    expect(of(99).calls).toEqual(['play', 'pause', 'remove']);
    expect(handles.every(h => h.calls.includes('remove'))).toBe(true);
  });

  it('should_read_back_saved_preferences_when_app_restarts', async () => {
    // Arrange
    const kv = new MemoryKV();
    await new StoredAudioPreferences(kv).save({ musicOn: false, effectsOn: true });

    // Act
    const loaded = await new StoredAudioPreferences(kv).load();

    // Assert
    expect(loaded).toEqual({ musicOn: false, effectsOn: true });
  });

  it('should_fall_back_to_defaults_when_stored_value_is_corrupted', async () => {
    // Arrange
    const kv = new MemoryKV();
    kv.data.set('hexablock.audio.v1', '{not json');

    // Act
    const loaded = await new StoredAudioPreferences(kv).load();

    // Assert
    expect(loaded).toBeUndefined();
  });
});
