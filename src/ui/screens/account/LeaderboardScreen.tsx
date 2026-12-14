import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { TranslateFn } from './LoginScreen';

export interface LeaderboardGameOption {
  readonly gameId: string;
  readonly labelKey: string;
}

export interface LeaderboardRowViewModel {
  readonly rank: number;
  readonly userId: string;
  readonly username?: string;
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
  readonly currentUsername?: string;
  readonly loading?: boolean;
  readonly errorKey?: string;
  readonly onSelectGame: (gameId: string) => void;
  readonly onChangeLevel?: (levelId: string | undefined) => void;
  readonly onRefresh?: () => void;
  readonly onBack?: () => void;
}

const formatDisplayName = (entry: LeaderboardRowViewModel): string => {
  const candidate = entry.username?.trim();
  if (candidate !== undefined && candidate.length > 0) return candidate;
  return entry.userId;
};

const formatDate = (iso: string): string => (iso.length >= 10 ? iso.slice(0, 10) : iso);

const podiumStyle = (rank: number) => {
  if (rank === 1) return { badge: styles.badgeGold, badgeText: styles.badgeGoldText, accent: styles.accentGold, medal: '🥇' };
  if (rank === 2) return { badge: styles.badgeSilver, badgeText: styles.badgeSilverText, accent: styles.accentSilver, medal: '🥈' };
  if (rank === 3) return { badge: styles.badgeBronze, badgeText: styles.badgeBronzeText, accent: styles.accentBronze, medal: '🥉' };
  return { badge: styles.badgeDefault, badgeText: styles.badgeDefaultText, accent: styles.accentDefault, medal: '' };
};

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
  currentUsername,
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

    <View style={styles.tabsGrid}>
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
            <Text numberOfLines={1} style={active ? styles.activeTabText : styles.tabText}>
              {t(game.labelKey)}
            </Text>
          </Pressable>
        );
      })}
    </View>

    {(onChangeLevel !== undefined || onRefresh !== undefined) && (
      <View style={styles.toolbar}>
        {onChangeLevel !== undefined && (
          <TextInput
            testID="leaderboard-level-input"
            style={styles.input}
            value={levelId ?? ''}
            onChangeText={(text) =>
              onChangeLevel(text.trim().length > 0 ? text.trim() : undefined)
            }
            placeholder={t('leaderboard.levelFilterPlaceholder')}
            placeholderTextColor="#7b8794"
            autoCapitalize="none"
            autoCorrect={false}
          />
        )}
        {onRefresh !== undefined && (
          <Pressable
            testID="leaderboard-refresh-button"
            accessibilityRole="button"
            style={[styles.refreshButton, loading && styles.refreshDisabled]}
            onPress={onRefresh}
            disabled={loading}
          >
            <Text style={styles.refreshText}>{t('leaderboard.refresh')}</Text>
          </Pressable>
        )}
      </View>
    )}

    {loading && (
      <View style={styles.loadingCard}>
        <ActivityIndicator size="small" color="#1e88e5" />
        <Text testID="leaderboard-loading" style={styles.loadingTitle}>
          {t('leaderboard.loading')}
        </Text>
        <Text testID="leaderboard-loading-hint" style={styles.loadingHint}>
          {t('api.wakingServer')}
        </Text>
      </View>
    )}

    {errorKey !== undefined && (
      <View style={styles.errorBox}>
        <Text testID="leaderboard-error" style={styles.error}>
          {t(errorKey)}
        </Text>
      </View>
    )}

    {!loading && entries.length === 0 ? (
      <View style={styles.emptyCard}>
        <Text style={styles.emptyIcon}>🏆</Text>
        <Text testID="leaderboard-empty" style={styles.empty}>
          {t('leaderboard.empty')}
        </Text>
      </View>
    ) : (
      <View style={styles.list}>
        {entries.map((entry) => {
          const displayName = formatDisplayName(entry);
          const initial = displayName.charAt(0).toUpperCase() || '?';
          const podium = podiumStyle(entry.rank);
          const isMe =
            currentUsername !== undefined &&
            displayName.toLowerCase() === currentUsername.trim().toLowerCase();

          return (
            <View
              key={`${entry.rank}-${entry.userId}-${entry.achievedAt}`}
              testID={`leaderboard-row-${entry.rank}`}
              style={[styles.row, podium.accent, isMe && styles.rowMe]}
            >
              <View style={[styles.rankBadge, podium.badge]}>
                <Text style={[styles.rankText, podium.badgeText]}>
                  {podium.medal.length > 0 ? `${podium.medal} #${entry.rank}` : `#${entry.rank}`}
                </Text>
              </View>

              <View style={[styles.avatar, isMe && styles.avatarMe]}>
                <Text style={styles.avatarText}>{initial}</Text>
              </View>

              <View style={styles.playerBlock}>
                <View style={styles.nameLine}>
                  <Text numberOfLines={1} style={styles.playerName}>
                    {displayName}
                  </Text>
                  {isMe && (
                    <View style={styles.mePill}>
                      <Text style={styles.mePillText}>{t('leaderboard.you')}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.dateText}>{formatDate(entry.achievedAt)}</Text>
              </View>

              <View style={styles.scoreBlock}>
                <Text style={styles.score}>{String(entry.score)}</Text>
                <Text style={styles.scoreUnit}>{t('leaderboard.points')}</Text>
              </View>
            </View>
          );
        })}
      </View>
    )}
  </ScrollView>
);

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20, gap: 14, backgroundColor: '#eef2f7' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backButton: { minHeight: 44, paddingHorizontal: 15, borderRadius: 13, backgroundColor: '#1e293b', justifyContent: 'center' },
  backText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  title: { fontSize: 25, fontWeight: '800', color: '#0f172a' },
  tabsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  tab: {
    width: '48.5%',
    minHeight: 46,
    borderWidth: 1.5,
    borderColor: '#dde4ee',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    shadowColor: '#0f172a',
    shadowOpacity: 0.04,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  activeTab: { backgroundColor: '#1e88e5', borderColor: '#1e88e5' },
  tabText: { color: '#1e293b', fontWeight: '700', fontSize: 15 },
  activeTabText: { color: '#ffffff', fontWeight: '800', fontSize: 15 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    flex: 1,
    minHeight: 46,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#0f172a',
  },
  refreshButton: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshDisabled: { opacity: 0.45 },
  refreshText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  errorBox: { backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca', borderRadius: 12, padding: 12 },
  error: { color: '#b91c1c', fontWeight: '600', textAlign: 'center' },
  loadingCard: {
    backgroundColor: '#eff6ff',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
    padding: 16,
    alignItems: 'center',
    gap: 6,
  },
  loadingTitle: { color: '#1d4ed8', fontSize: 15, fontWeight: '700', textAlign: 'center' },
  loadingHint: { color: '#3b82f6', fontSize: 13, fontWeight: '500', textAlign: 'center' },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#dde4ee',
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyIcon: { fontSize: 34 },
  empty: { color: '#64748b', textAlign: 'center', fontSize: 15, fontWeight: '600' },
  list: { gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e1e5ec',
    borderLeftWidth: 5,
  },
  rowMe: { borderColor: '#1e88e5', backgroundColor: '#f0f7ff' },
  accentGold: { borderLeftColor: '#f59f00' },
  accentSilver: { borderLeftColor: '#868e96' },
  accentBronze: { borderLeftColor: '#d9480f' },
  accentDefault: { borderLeftColor: '#cbd2d9' },
  rankBadge: { minWidth: 54, paddingVertical: 5, paddingHorizontal: 8, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  badgeGold: { backgroundColor: '#fff3bf' },
  badgeSilver: { backgroundColor: '#e9ecef' },
  badgeBronze: { backgroundColor: '#ffe8cc' },
  badgeDefault: { backgroundColor: '#f1f5f9' },
  rankText: { fontWeight: '800', fontSize: 13 },
  badgeGoldText: { color: '#9c6500' },
  badgeSilverText: { color: '#495057' },
  badgeBronzeText: { color: '#a64100' },
  badgeDefaultText: { color: '#475569' },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#334e68', alignItems: 'center', justifyContent: 'center' },
  avatarMe: { backgroundColor: '#1e88e5' },
  avatarText: { color: '#ffffff', fontWeight: '800', fontSize: 15 },
  playerBlock: { flex: 1, gap: 2 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  playerName: { fontWeight: '700', fontSize: 16, color: '#1f2933', flexShrink: 1 },
  mePill: { backgroundColor: '#d0ebff', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  mePillText: { color: '#1864ab', fontSize: 11, fontWeight: '800' },
  dateText: { fontSize: 12, color: '#829ab1' },
  scoreBlock: { alignItems: 'flex-end', minWidth: 56 },
  score: { fontWeight: '800', fontSize: 19, color: '#1f2933' },
  scoreUnit: { fontSize: 11, fontWeight: '600', color: '#616e7c' },
});
