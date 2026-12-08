import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { createTranslator, type Language } from './src/infrastructure/i18n/messages';
import { createContainer } from './src/main/container';
import { GameSessionScreen } from './src/ui/screens/game';
import { GameMenuScreen } from './src/ui/screens/menu';

type Route = { readonly name: 'menu' } | { readonly name: 'game'; readonly gameId: string };

/** Built once: the composition root wires every game, presenter and input adapter. */
const container = createContainer();

/**
 * App shell: menu → game screen, and the language switch. Navigation is plain state for now (no
 * extra dependency); level selection and the stack navigator come with UI-01.
 */
export default function App() {
  const [route, setRoute] = useState<Route>({ name: 'menu' });
  const [language, setLanguage] = useState<Language>('es');
  const t = useMemo(() => createTranslator(language), [language]);
  const start = useMemo(() => (route.name === 'game' ? { gameId: route.gameId } : null), [route]);

  return (
    <View style={styles.root}>
      {start === null ? (
        <GameMenuScreen
          gameIds={container.catalog.ids()}
          t={t}
          onPick={gameId => setRoute({ name: 'game', gameId })}
          onToggleLanguage={() => setLanguage(language === 'es' ? 'en' : 'es')}
        />
      ) : (
        <GameSessionScreen
          key={start.gameId}
          createSession={container.createGameSession}
          start={start}
          t={t}
          onExit={() => setRoute({ name: 'menu' })}
        />
      )}
      <StatusBar style="dark" />
    </View>
  );
}

/** Keeps content below the status bar / notch without an extra safe-area dependency. */
const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: '#f4f6fa', paddingTop: Platform.OS === 'ios' ? 50 : 28 } });
