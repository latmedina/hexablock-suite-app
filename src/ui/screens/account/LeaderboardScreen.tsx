import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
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
  readonly onBack?: () => void;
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
  onBack,
}: LeaderboardScreenProps) => (
  <ScrollView contentContainerStyle={styles.container}>
    {onBack !== undefined ? (
      <View style={styles.header}>
        <Pressable testID="leaderboard-back" accessibilityRole="button" onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>{t('game.exit')}</Text>
        </Pressable>
        <Text testID="leaderboard-title" style={styles.title}>
          {t('leaderboard.title')}
        </Text>
      </View>
    ) : (
      <Text testID="leaderboard-title" style={styles.title}>
        {t('leaderboard.title')}
      </Text>
    )}

    <View style={styles.tabs}>
      {games.map((game) => {
        const active = game.gameId === selectedGameId;
        return (
          <Pressable
            key={game.gameId}
            testID={`leaderboard-game-${game.gameId}`}
            accessibilityRole="button"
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
        autoCorrect={false}
      />
    )}

    {onRefresh !== undefined && (
      <Pressable
        testID="leaderboard-refresh-button"
        accessibilityRole="button"
        style={styles.refreshButton}
        onPress={onRefresh}
        disabled={loading}
      >
        <Text style={styles.refreshText}>{t('leaderboard.refresh')}</Text>
      </Pressable>
    )}

    {loading && (
      <Text testID="leaderboard-loading" style={styles.empty}>
        {t('leaderboard.loading')}
      </Text>
    )}

    {errorKey !== undefined && (
      <Text testID="leaderboard-error" style={styles.error}>
        {t(errorKey)}
      </Text>
    )}

    {!loading && entries.length === 0 ? (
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
  </ScrollView>
);

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20, gap: 12, backgroundColor: '#f4f6fa' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backButton: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#1f2933', justifyContent: 'center' },
  backText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  title: { fontSize: 24, fontWeight: '800', color: '#1f2933' },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tab: {
    borderWidth: 1,
    borderColor: '#cbd2d9',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  activeTab: { backgroundColor: '#1e88e5', borderColor: '#1e88e5' },
  tabText: { color: '#1f2933', fontWeight: '600' },
  activeTabText: { color: '#ffffff', fontWeight: '700' },
  input: { borderWidth: 1, borderColor: '#cbd2d9', backgroundColor: '#ffffff', borderRadius: 10, padding: 12, fontSize: 15 },
  refreshButton: { alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 12 },
  refreshText: { color: '#1e88e5', fontWeight: '700', fontSize: 15 },
  error: { color: '#d32f2f', fontWeight: '600' },
  empty: { color: '#616e7c', textAlign: 'center', marginTop: 16 },
  list: { gap: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e1e5ec',
  },
  rank: { fontWeight: '700', width: 36, color: '#1f2933' },
  player: { flex: 1, color: '#3e4651' },
  score: { fontWeight: '800', color: '#1f2933' },
});
