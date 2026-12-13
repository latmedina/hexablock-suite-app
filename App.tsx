import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import type { AudioFacade } from './src/adapters/audio/AudioFacade';
import { GameAudioObserver } from './src/adapters/audio/GameAudioObserver';
import { ApplicationError } from './src/application/ApplicationError';
import type { GameProgress } from './src/application/use-cases/progress/GetGameProgressUseCase';
import type { GameEvent } from './src/domain/engine/GameEvent';
import type { LevelDefinition } from './src/domain/IVariantFactory';
import { createTranslator, type Language } from './src/infrastructure/i18n/messages';
import { ReactNativeAsyncStorage } from './src/infrastructure/storage/AsyncStorageAdapter';
import { createAudio } from './src/main/audio';
import { createContainer, type Container } from './src/main/container';
import {
  LeaderboardScreen,
  LoginScreen,
  type AuthMode,
  type LeaderboardRowViewModel,
} from './src/ui/screens/account';
import { GameSessionScreen } from './src/ui/screens/game';
import { GameMenuScreen, LevelSelectScreen, SettingsScreen, type LevelTileStatus } from './src/ui/screens/menu';

type Route =
  | { readonly name: 'menu' }
  | { readonly name: 'settings' }
  | { readonly name: 'account' }
  | { readonly name: 'leaderboard' }
  | { readonly name: 'levels'; readonly gameId: string }
  | { readonly name: 'game'; readonly gameId: string; readonly levelIndex?: number };

export interface AppProps {
  /** Optional container override for tests; defaults to the app composition root. */
  readonly container?: Container;
}

const toErrorKey = (error: unknown): string =>
  error instanceof ApplicationError ? error.code : 'api.networkError';

/** Built once: the composition root wires every game, presenter, input adapter, level, progress and API sync store. */
const defaultContainer = createContainer({ storage: new ReactNativeAsyncStorage() });

/**
 * App shell: home → settings / account / leaderboard / (levels) → game, language switch, sound,
 * local progress and API synchronization. A game with levels opens the level grid (stars, locks);
 * any other game starts endless and shows its best score on the home card.
 */
export function AppShell({ container = defaultContainer }: AppProps = {}) {
  const gameIds = useMemo(() => container.catalog.ids(), [container]);
  const leaderboardGames = useMemo(
    () => gameIds.map(gameId => ({ gameId, labelKey: `game.${gameId}` })),
    [gameIds],
  );

  const [route, setRoute] = useState<Route>({ name: 'menu' });
  const [language, setLanguage] = useState<Language>('es');
  const [levels, setLevels] = useState<Readonly<Record<string, readonly LevelDefinition<unknown>[]>>>({});
  const [progress, setProgress] = useState<Readonly<Record<string, GameProgress>>>({});
  const [sound, setSound] = useState({ musicOn: true, effectsOn: true });
  const [accountEmail, setAccountEmail] = useState<string | undefined>(undefined);
  const [accountUsername, setAccountUsername] = useState<string | undefined>(undefined);
  const [authLoading, setAuthLoading] = useState(false);
  const [authErrorKey, setAuthErrorKey] = useState<string | undefined>(undefined);
  const [accountStatusKey, setAccountStatusKey] = useState<string | undefined>(undefined);
  const [apiUrl, setApiUrl] = useState(() => container.getApiUrl());
  const [apiUrlSaved, setApiUrlSaved] = useState(false);
  const [leaderboardGameId, setLeaderboardGameId] = useState<string>(() => gameIds[0] ?? 'hexa-lines');
  const [leaderboardLevelId, setLeaderboardLevelId] = useState<string | undefined>(undefined);
  const [leaderboardEntries, setLeaderboardEntries] = useState<readonly LeaderboardRowViewModel[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardErrorKey, setLeaderboardErrorKey] = useState<string | undefined>(undefined);
  const [leaderboardRefreshNonce, setLeaderboardRefreshNonce] = useState(0);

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

  // Restore saved JWT session, email and API server URL without touching the network.
  useEffect(() => {
    let alive = true;
    void container
      .restoreAccount()
      .then(restored => {
        if (!alive) return;
        setAccountEmail(restored.email);
        setAccountUsername(restored.username);
        setApiUrl(restored.apiUrl);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [container]);

  const loadLevels = useCallback(async () => {
    const entries = await Promise.all(gameIds.map(async id => [id, await container.levels.list(id)] as const));
    return Object.fromEntries(entries);
  }, [container, gameIds]);

  useEffect(() => {
    let alive = true;
    void loadLevels().then(nextLevels => {
      if (alive) setLevels(nextLevels);
    });
    return () => {
      alive = false;
    };
  }, [loadLevels]);

  const refreshProgressFor = useCallback(
    async (levelMap: Readonly<Record<string, readonly LevelDefinition<unknown>[]>>) => {
      try {
        const entries = await Promise.all(
          gameIds.map(async gameId => {
            const levelIds = (levelMap[gameId] ?? []).map(level => level.levelId);
            return [gameId, await container.getProgress.execute({ gameId, levelIds })] as const;
          }),
        );
        setProgress(Object.fromEntries(entries));
      } catch {
        // progress is shown best effort; the menu still works without it
      }
    },
    [container, gameIds],
  );

  // Saved progress changes after a game or sync: reload it whenever home or a level grid is shown.
  useEffect(() => {
    if (route.name === 'menu' || route.name === 'levels') void refreshProgressFor(levels);
  }, [route, levels, refreshProgressFor]);

  // Query leaderboard whenever the leaderboard screen is visible or its filters/refresh change.
  useEffect(() => {
    if (route.name !== 'leaderboard') return;
    let alive = true;
    setLeaderboardLoading(true);
    setLeaderboardErrorKey(undefined);
    void container.getLeaderboard
      .execute({
        gameId: leaderboardGameId,
        ...(leaderboardLevelId !== undefined ? { levelId: leaderboardLevelId } : {}),
        limit: 20,
      })
      .then(response => {
        if (!alive) return;
        setLeaderboardEntries(
          response.entries.map((entry, index) => ({
            rank: index + 1,
            userId: entry.userId,
            ...(entry.username !== undefined ? { username: entry.username } : {}),
            score: entry.score,
            achievedAt: entry.achievedAt,
          })),
        );
      })
      .catch((error: unknown) => {
        if (!alive) return;
        setLeaderboardEntries([]);
        setLeaderboardErrorKey(toErrorKey(error));
      })
      .finally(() => {
        if (alive) setLeaderboardLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [route.name, container, leaderboardGameId, leaderboardLevelId, leaderboardRefreshNonce]);

  const handleAuthSubmit = useCallback(
    async (credentials: {
      readonly email: string;
      readonly password: string;
      readonly mode: AuthMode;
      readonly username?: string;
    }) => {
      if (credentials.email.trim().length === 0 || credentials.password.length === 0) {
        setAuthErrorKey('auth.invalidInput');
        return;
      }
      setAuthLoading(true);
      setAuthErrorKey(undefined);
      setAccountStatusKey(undefined);
      try {
        const user =
          credentials.mode === 'login'
            ? await container.login(credentials.email, credentials.password)
            : await container.register(credentials.email, credentials.password, credentials.username);
        setAccountEmail(user.email);
        setAccountUsername(user.username);
        const nextLevels = await loadLevels();
        setLevels(nextLevels);
        await refreshProgressFor(nextLevels);
        setAccountStatusKey('account.synced');
      } catch (error: unknown) {
        setAuthErrorKey(toErrorKey(error));
      } finally {
        setAuthLoading(false);
      }
    },
    [container, loadLevels, refreshProgressFor],
  );

  const handleSyncNow = useCallback(async () => {
    setAuthLoading(true);
    setAuthErrorKey(undefined);
    setAccountStatusKey('account.syncing');
    try {
      const synced = await container.syncAllGames();
      const nextLevels = await container.refreshRemoteLevels();
      setLevels(nextLevels);
      await refreshProgressFor(nextLevels);
      setAccountStatusKey(synced ? 'account.synced' : 'account.syncFailed');
    } catch (error: unknown) {
      setAuthErrorKey(toErrorKey(error));
      setAccountStatusKey('account.syncFailed');
    } finally {
      setAuthLoading(false);
    }
  }, [container, refreshProgressFor]);

  const handleLogout = useCallback(async () => {
    setAuthLoading(true);
    try {
      await container.logout();
      setAccountEmail(undefined);
      setAccountUsername(undefined);
      setAccountStatusKey(undefined);
      setAuthErrorKey(undefined);
    } finally {
      setAuthLoading(false);
    }
  }, [container]);

  const handleSaveApiUrl = useCallback(
    async (nextUrl: string) => {
      const saved = await container.setApiUrl(nextUrl);
      setApiUrl(saved);
      setApiUrlSaved(true);
    },
    [container],
  );

  const createSession = useMemo(() => {
    const observer = { current: null as GameAudioObserver | null };
    const onEvents = (events: readonly GameEvent[]) => {
      if (audio.current === null) return;
      observer.current ??= new GameAudioObserver(audio.current);
      for (const event of events) observer.current.onEvent(event);
      observer.current.flush();
    };
    return () => container.createGameSession(onEvents);
  }, [container]);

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
          apiUrl={apiUrl}
          apiUrlSaved={apiUrlSaved}
          onSaveApiUrl={handleSaveApiUrl}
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
    if (route.name === 'account') {
      return (
        <LoginScreen
          t={t}
          {...(accountEmail !== undefined ? { authenticatedEmail: accountEmail } : {})}
          {...(accountUsername !== undefined ? { authenticatedUsername: accountUsername } : {})}
          loading={authLoading}
          {...(authErrorKey !== undefined ? { errorKey: authErrorKey } : {})}
          {...(accountStatusKey !== undefined ? { statusKey: accountStatusKey } : {})}
          onSubmit={handleAuthSubmit}
          onSyncNow={handleSyncNow}
          onLogout={handleLogout}
          onBack={() => setRoute({ name: 'menu' })}
        />
      );
    }
    if (route.name === 'leaderboard') {
      return (
        <LeaderboardScreen
          t={t}
          games={leaderboardGames}
          selectedGameId={leaderboardGameId}
          {...(leaderboardLevelId !== undefined ? { levelId: leaderboardLevelId } : {})}
          entries={leaderboardEntries}
          {...(accountUsername !== undefined ? { currentUsername: accountUsername } : {})}
          loading={leaderboardLoading}
          {...(leaderboardErrorKey !== undefined ? { errorKey: leaderboardErrorKey } : {})}
          onSelectGame={nextGameId => {
            setLeaderboardGameId(nextGameId);
            setLeaderboardLevelId(undefined);
          }}
          onChangeLevel={setLeaderboardLevelId}
          onRefresh={() => setLeaderboardRefreshNonce(n => n + 1)}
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
        {...((accountUsername ?? accountEmail) !== undefined ? { authenticatedEmail: accountUsername ?? accountEmail } : {})}
        onPick={pick}
        onToggleLanguage={toggleLanguage}
        onOpenSettings={() => {
          setApiUrlSaved(false);
          setRoute({ name: 'settings' });
        }}
        onOpenAccount={() => {
          setAuthErrorKey(undefined);
          setAccountStatusKey(undefined);
          setRoute({ name: 'account' });
        }}
        onOpenLeaderboard={() => setRoute({ name: 'leaderboard' })}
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

/** Root component registered by Expo (`index.ts`). */
export default function App() {
  return <AppShell />;
}

/** Keeps content below the status bar / notch without an extra safe-area dependency. */
const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: '#f4f6fa', paddingTop: Platform.OS === 'ios' ? 50 : 28 } });
