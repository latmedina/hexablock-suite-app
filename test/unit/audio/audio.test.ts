import { AudioFacade } from '../../../src/adapters/audio/AudioFacade';
import { GameAudioObserver } from '../../../src/adapters/audio/GameAudioObserver';
import type { AudioPreferences, IAudioPreferencesStore } from '../../../src/application/ports/audio';
import { SilentAudioPlayer } from '../../../src/infrastructure/audio/SilentAudioPlayer';

class MemoryPrefs implements IAudioPreferencesStore {
  constructor(public saved?: AudioPreferences) {}
  async load() {
    return this.saved;
  }
  async save(p: AudioPreferences) {
    this.saved = p;
  }
}

describe('audio facade and game observer', () => {
  it('should_start_music_when_preferences_allow_it_on_load', async () => {
    // Arrange
    const player = new SilentAudioPlayer();
    const audio = new AudioFacade(player, new MemoryPrefs());

    // Act
    await audio.load();

    // Assert
    expect(player.musicPlaying).toBe(true);
  });

  it('should_keep_mute_across_restarts_when_music_is_turned_off', async () => {
    // Arrange
    const store = new MemoryPrefs();
    const first = new AudioFacade(new SilentAudioPlayer(), store);
    await first.load();
    await first.toggleMusic();
    const player = new SilentAudioPlayer();

    // Act: app restarts with the same storage
    await new AudioFacade(player, store).load();

    // Assert
    expect(store.saved).toEqual({ musicOn: false, effectsOn: true });
    expect(player.musicPlaying).toBe(false);
  });

  it('should_play_no_effect_when_effects_are_muted', async () => {
    // Arrange
    const player = new SilentAudioPlayer();
    const audio = new AudioFacade(player, new MemoryPrefs({ musicOn: false, effectsOn: false }));
    await audio.load();

    // Act
    audio.play('line');

    // Assert
    expect(player.played).toHaveLength(0);
  });

  it('should_play_the_most_important_sound_when_a_turn_emits_several_events', async () => {
    // Arrange
    const player = new SilentAudioPlayer();
    const audio = new AudioFacade(player, new MemoryPrefs());
    await audio.load();
    const observer = new GameAudioObserver(audio);

    // Act
    observer.onEvent({ type: 'LineCleared', lines: 2, cells: 15 });
    observer.onEvent({ type: 'MoveApplied' });
    observer.onEvent({ type: 'ScoreChanged', score: 344, points: 344 });
    const sound = observer.flush();

    // Assert
    expect(sound).toBe('line');
    expect(player.played).toEqual(['line']);
  });

  it('should_play_nothing_when_turn_has_no_audible_event', async () => {
    // Arrange
    const player = new SilentAudioPlayer();
    const observer = new GameAudioObserver(new AudioFacade(player, new MemoryPrefs()));

    // Act
    observer.onEvent({ type: 'ScoreChanged', score: 1, points: 1 });

    // Assert
    expect(observer.flush()).toBeUndefined();
    expect(player.played).toHaveLength(0);
  });
});
