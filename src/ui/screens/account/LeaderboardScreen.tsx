import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { TranslateFn } from './LoginScreen';

export interface LeaderboardGameOption {
  readonly gameId: string;
  readonly labelKey: string;
}

export interface LeaderboardRowViewModel {
  readonly rank: number;
  readonly userId: string;
  readonly score: number;
  readonly achievedAt: string;
}

export interface LeaderboardScreenProps {
  /** i18n translator (zero hard-coded visible text in screens). */
  readonly t: TranslateFn;
  readonly games: readonly LeaderboardGameOption[];
  readonly selectedGameId: string;
  readonly levelId?: string;
  readonly entries: readonly LeaderboardRowViewModel[];
  readonly loading?: boolean;
  readonly errorKey?: string;
  readonly onSelectGame: (gameId: string) => void;
  readonly onChangeLevel?: (levelId: string | undefined) => void;
  readonly onRefresh?: () => void;
}

/**
 * Generic ranking screen for every variant (endless or per-level).
 * Never imports any variant and contains zero `if (gameId === ...)` branches.
 */
export const LeaderboardScreen = ({
  t,
  games,
  selectedGameId,
  levelId,
  entries,
  loading = false,
  errorKey,
  onSelectGame,
  onChangeLevel,
  onRefresh,
}: LeaderboardScreenProps) => (
  <View style={styles.container}>
    <Text testID="leaderboard-title" style={styles.title}>
      {t('leaderboard.title')}
    </Text>

    <View style={styles.tabs}>
      {games.map((game) => {
        const active = game.gameId === selectedGameId;
        return (
          <Pressable
            key={game.gameId}
            testID={`leaderboard-game-${game.gameId}`}
            style={[styles.tab, active && styles.activeTab]}
            onPress={() => onSelectGame(game.gameId)}
          >
            <Text style={active ? styles.activeTabText : styles.tabText}>
              {t(game.labelKey)}
            </Text>
          </Pressable>
        );
      })}
    </View>

    {onChangeLevel !== undefined && (
      <TextInput
        testID="leaderboard-level-input"
        style={styles.input}
        value={levelId ?? ''}
        onChangeText={(text) =>
          onChangeLevel(text.trim().length > 0 ? text.trim() : undefined)
        }
        placeholder={t('leaderboard.levelFilterPlaceholder')}
        autoCapitalize="none"
      />
    )}

    {onRefresh !== undefined && (
      <Pressable
        testID="leaderboard-refresh-button"
        style={styles.refreshButton}
        onPress={onRefresh}
        disabled={loading}
      >
        <Text style={styles.refreshText}>{t('leaderboard.refresh')}</Text>
      </Pressable>
    )}

    {errorKey !== undefined && (
      <Text testID="leaderboard-error" style={styles.error}>
        {t(errorKey)}
      </Text>
    )}

    {entries.length === 0 ? (
      <Text testID="leaderboard-empty" style={styles.empty}>
        {t('leaderboard.empty')}
      </Text>
    ) : (
      <View style={styles.list}>
        {entries.map((entry) => (
          <View
            key={`${entry.rank}-${entry.userId}-${entry.achievedAt}`}
            testID={`leaderboard-row-${entry.rank}`}
            style={styles.row}
          >
            <Text style={styles.rank}>{`#${entry.rank}`}</Text>
            <Text style={styles.player}>{entry.userId}</Text>
            <Text style={styles.score}>{String(entry.score)}</Text>
          </View>
        ))}
      </View>
    )}
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 12 },
  title: { fontSize: 22, fontWeight: '700' },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tab: {
    borderWidth: 1,
    borderColor: '#cbd2d9',
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  activeTab: { backgroundColor: '#1e88e5', borderColor: '#1e88e5' },
  tabText: { color: '#1f2933' },
  activeTabText: { color: '#ffffff', fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#cbd2d9', borderRadius: 8, padding: 10 },
  refreshButton: { alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 12 },
  refreshText: { color: '#1e88e5', fontWeight: '600' },
  error: { color: '#d32f2f' },
  empty: { color: '#616e7c', textAlign: 'center', marginTop: 16 },
  list: { gap: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#f5f7fa',
  },
  rank: { fontWeight: '700', width: 36 },
  player: { flex: 1 },
  score: { fontWeight: '700' },
});
