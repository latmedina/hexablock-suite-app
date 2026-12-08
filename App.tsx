import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import type { LevelDefinition } from './src/domain/IVariantFactory';
import { createTranslator, type Language } from './src/infrastructure/i18n/messages';
import { createContainer } from './src/main/container';
import { GameSessionScreen } from './src/ui/screens/game';
import { GameMenuScreen, LevelSelectScreen } from './src/ui/screens/menu';

type Route =
  | { readonly name: 'menu' }
  | { readonly name: 'levels'; readonly gameId: string }
  | { readonly name: 'game'; readonly gameId: string; readonly levelIndex?: number };

/** Built once: the composition root wires every game, presenter, input adapter and level source. */
const container = createContainer();
const gameIds = container.catalog.ids();

/**
 * App shell: menu → (levels) → game, and the language switch. A game with bundled levels opens the
 * level grid; any other game starts endless. Plain state, no navigation dependency.
 */
export default function App() {
  const [route, setRoute] = useState<Route>({ name: 'menu' });
  const [language, setLanguage] = useState<Language>('es');
  const [levels, setLevels] = useState<Readonly<Record<string, readonly LevelDefinition<unknown>[]>>>({});
  const t = useMemo(() => createTranslator(language), [language]);

  useEffect(() => {
    let alive = true;
    void Promise.all(gameIds.map(async id => [id, await container.levels.list(id)] as const)).then(entries => {
      if (alive) setLevels(Object.fromEntries(entries));
    });
    return () => {
      alive = false;
    };
  }, []);

  const levelsOf = (gameId: string) => levels[gameId] ?? [];
  const pick = (gameId: string) =>
    setRoute(levelsOf(gameId).length > 0 ? { name: 'levels', gameId } : { name: 'game', gameId });

  const start = useMemo(() => {
    if (route.name !== 'game') return null;
    const level = route.levelIndex === undefined ? undefined : levels[route.gameId]?.[route.levelIndex];
    return { gameId: route.gameId, ...(level !== undefined && { level }) };
  }, [route, levels]);

  const screen = () => {
    if (route.name === 'levels') {
      return (
        <LevelSelectScreen
          gameId={route.gameId}
          levelIds={levelsOf(route.gameId).map(level => level.levelId)}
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
          createSession={container.createGameSession}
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
        onPick={pick}
        onToggleLanguage={() => setLanguage(language === 'es' ? 'en' : 'es')}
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
