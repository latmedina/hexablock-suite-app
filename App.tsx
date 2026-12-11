import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GameAudioObserver } from './src/adapters/audio/GameAudioObserver';
import type { AudioFacade } from './src/adapters/audio/AudioFacade';
import type { GameProgress } from './src/application/use-cases/progress/GetGameProgressUseCase';
import type { GameEvent } from './src/domain/engine/GameEvent';
import type { LevelDefinition } from './src/domain/IVariantFactory';
import { createTranslator, type Language } from './src/infrastructure/i18n/messages';
import { ReactNativeAsyncStorage } from './src/infrastructure/storage/AsyncStorageAdapter';
import { createAudio } from './src/main/audio';
import { createContainer } from './src/main/container';
import { GameSessionScreen } from './src/ui/screens/game';
import { GameMenuScreen, LevelSelectScreen, SettingsScreen, type LevelTileStatus } from './src/ui/screens/menu';

type Route =
  | { readonly name: 'menu' }
  | { readonly name: 'settings' }
  | { readonly name: 'levels'; readonly gameId: string }
  | { readonly name: 'game'; readonly gameId: string; readonly levelIndex?: number };

/** Built once: the composition root wires every game, presenter, input adapter, level and progress store. */
const container = createContainer({ storage: new ReactNativeAsyncStorage() });
const gameIds = container.catalog.ids();

/**
 * App shell: home → settings, home → (levels) → game, language switch, sound and saved progress.
 * A game with bundled levels opens the level grid (stars, locks); any other game starts endless and
 * shows its best score on the home card. Plain state, no navigation dependency.
 */
export default function App() {
  const [route, setRoute] = useState<Route>({ name: 'menu' });
  const [language, setLanguage] = useState<Language>('es');
  const [levels, setLevels] = useState<Readonly<Record<string, readonly LevelDefinition<unknown>[]>>>({});
  const [progress, setProgress] = useState<Readonly<Record<string, GameProgress>>>({});
  const [sound, setSound] = useState({ musicOn: true, effectsOn: true });
  const audio = useRef<AudioFacade | null>(null);
  const t = useMemo(() => createTranslator(language), [language]);
  const toggleLanguage = () => setLanguage(language === 'es' ? 'en' : 'es');

  // Sound is optional: a device or test without audio keeps playing silently.
  useEffect(() => {
    let alive = true;
    createAudio()
      .then(async facade => {
        const prefs = await facade.load();
        if (!alive) return;
        audio.current = facade;
        setSound(prefs);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    void Promise.all(gameIds.map(async id => [id, await container.levels.list(id)] as const)).then(entries => {
      if (alive) setLevels(Object.fromEntries(entries));
    });
    return () => {
      alive = false;
    };
  }, []);

  const refreshProgress = useCallback(async () => {
    try {
      const entries = await Promise.all(
        gameIds.map(async gameId => {
          const levelIds = (levels[gameId] ?? []).map(level => level.levelId);
          return [gameId, await container.getProgress.execute({ gameId, levelIds })] as const;
        }),
      );
      setProgress(Object.fromEntries(entries));
    } catch {
      // progress is shown best effort; the menu still works without it
    }
  }, [levels]);

  // Saved progress changes after a game: reload it whenever the home or a level grid is shown.
  useEffect(() => {
    if (route.name === 'menu' || route.name === 'levels') void refreshProgress();
  }, [route, refreshProgress]);

  const createSession = useMemo(() => {
    const observer = { current: null as GameAudioObserver | null };
    const onEvents = (events: readonly GameEvent[]) => {
      if (audio.current === null) return;
      observer.current ??= new GameAudioObserver(audio.current);
      for (const event of events) observer.current.onEvent(event);
      observer.current.flush();
    };
    return () => container.createGameSession(onEvents);
  }, []);

  const levelsOf = (gameId: string) => levels[gameId] ?? [];
  const pick = (gameId: string) =>
    setRoute(levelsOf(gameId).length > 0 ? { name: 'levels', gameId } : { name: 'game', gameId });

  const start = useMemo(() => {
    if (route.name !== 'game') return null;
    const level = route.levelIndex === undefined ? undefined : levels[route.gameId]?.[route.levelIndex];
    return { gameId: route.gameId, ...(level !== undefined && { level }) };
  }, [route, levels]);

  const best = useMemo(() => {
    const out: Record<string, number> = {};
    for (const [gameId, p] of Object.entries(progress)) if (p.highScore !== undefined) out[gameId] = p.highScore;
    return out;
  }, [progress]);

  const screen = () => {
    if (route.name === 'settings') {
      return (
        <SettingsScreen
          t={t}
          musicOn={sound.musicOn}
          effectsOn={sound.effectsOn}
          onToggleMusic={() => {
            const facade = audio.current;
            if (facade === null) setSound(s => ({ ...s, musicOn: !s.musicOn }));
            else void facade.toggleMusic().then(setSound);
          }}
          onToggleEffects={() => {
            const facade = audio.current;
            if (facade === null) setSound(s => ({ ...s, effectsOn: !s.effectsOn }));
            else void facade.toggleEffects().then(setSound);
          }}
          onToggleLanguage={toggleLanguage}
          onBack={() => setRoute({ name: 'menu' })}
        />
      );
    }
    if (route.name === 'levels') {
      const status: Record<string, LevelTileStatus> = {};
      for (const level of progress[route.gameId]?.levels ?? []) status[level.levelId] = level;
      return (
        <LevelSelectScreen
          gameId={route.gameId}
          levelIds={levelsOf(route.gameId).map(level => level.levelId)}
          status={status}
          t={t}
          onPick={levelIndex => setRoute({ name: 'game', gameId: route.gameId, levelIndex })}
          onBack={() => setRoute({ name: 'menu' })}
        />
      );
    }
    if (route.name === 'game' && start !== null) {
      const next = route.levelIndex === undefined ? undefined : route.levelIndex + 1;
      const hasNext = next !== undefined && next < levelsOf(route.gameId).length;
      return (
        <GameSessionScreen
          key={`${route.gameId}:${route.levelIndex ?? 'endless'}`}
          createSession={createSession}
          start={start}
          t={t}
          {...(hasNext && { onNextLevel: () => setRoute({ name: 'game', gameId: route.gameId, levelIndex: next }) })}
          onExit={() => setRoute(route.levelIndex === undefined ? { name: 'menu' } : { name: 'levels', gameId: route.gameId })}
        />
      );
    }
    return (
      <GameMenuScreen
        gameIds={gameIds}
        t={t}
        best={best}
        onPick={pick}
        onToggleLanguage={toggleLanguage}
        onOpenSettings={() => setRoute({ name: 'settings' })}
      />
    );
  };

  return (
    <View style={styles.root}>
      {screen()}
      <StatusBar style="dark" />
    </View>
  );
}

/** Keeps content below the status bar / notch without an extra safe-area dependency. */
const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: '#f4f6fa', paddingTop: Platform.OS === 'ios' ? 50 : 28 } });
