import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioSource } from 'expo-audio';
import { AudioFacade } from '../adapters/audio/AudioFacade';
import { GameAudioObserver } from '../adapters/audio/GameAudioObserver';
import type { GameEventSink } from '../adapters/viewmodels/GameSessionViewModel';
import { NativeAudioPlayer } from '../infrastructure/audio/NativeAudioPlayer';
import { EFFECTS, MUSIC } from '../infrastructure/audio/sounds';
import { StoredAudioPreferences } from '../infrastructure/audio/StoredAudioPreferences';

export type { AudioFacade };

/**
 * Builds the app's single AudioFacade (Singleton by composition: created once at start-up).
 * Call `await audio.load()` once when the app starts; it restores mute and starts the music.
 */
export const createAudio = async (): Promise<AudioFacade> => {
  await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' });
  const player = new NativeAudioPlayer(source => createAudioPlayer(source as AudioSource), EFFECTS, MUSIC);
  return new AudioFacade(player, new StoredAudioPreferences(AsyncStorage));
};

/** Bridges game events to the active AudioFacade from the Composition Root so UI shells never import domain events. */
export const createAudioEventSink = (getFacade: () => AudioFacade | null): GameEventSink => {
  let observer: GameAudioObserver | null = null;
  return events => {
    const facade = getFacade();
    if (facade === null) return;
    observer ??= new GameAudioObserver(facade);
    for (const event of events) observer.onEvent(event);
    observer.flush();
  };
};
