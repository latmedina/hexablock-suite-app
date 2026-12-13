import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export interface GameMenuScreenProps {
  /** Game ids registered in the catalog, in menu order. A new game appears with no change here. */
  readonly gameIds: readonly string[];
  readonly t: (key: string) => string;
  readonly onPick: (gameId: string) => void;
  readonly onToggleLanguage: () => void;
  /** Opens the settings screen (sound, music, language, API URL). */
  readonly onOpenSettings?: () => void;
  /** Opens the account login / sync screen (SYNC-01). */
  readonly onOpenAccount?: () => void;
  /** Opens the global leaderboard screen (SYNC-01). */
  readonly onOpenLeaderboard?: () => void;
  /** Signed-in username or email shown on the account button when authenticated. */
  readonly authenticatedEmail?: string;
  /** Best score per endless game id, shown on its card. */
  readonly best?: Readonly<Record<string, number>>;
}

/** Deterministic accent palette applied by position so any registered game gets a cohesive tint. */
const CARD_ACCENTS: readonly string[] = ['#1e88e5', '#f59e0b', '#10b981', '#8b5cf6', '#ec4899'];

/** First screen: one card per registered game, plus language, settings, account and ranking. */
export const GameMenuScreen = ({
  gameIds,
  t,
  onPick,
  onToggleLanguage,
  onOpenSettings,
  onOpenAccount,
  onOpenLeaderboard,
  authenticatedEmail,
  best,
}: GameMenuScreenProps) => (
  <ScrollView contentContainerStyle={styles.screen}>
    <View style={styles.header}>
      <View style={styles.brandBlock}>
        <Text style={styles.title}>{`⬡ ${t('app.title')}`}</Text>
        <Text style={styles.subtitle}>{t('app.subtitle')}</Text>
      </View>
      <View style={styles.actions}>
        <Pressable testID="menu-language" accessibilityRole="button" onPress={onToggleLanguage} style={styles.chipButton}>
          <Text style={styles.chipText}>{t('app.language')}</Text>
        </Pressable>
        {onOpenSettings !== undefined && (
          <Pressable
            testID="menu-settings"
            accessibilityRole="button"
            accessibilityLabel={t('settings.title')}
            onPress={onOpenSettings}
            style={styles.chipButton}
          >
            <Text style={styles.chipText}>{`⚙ ${t('settings.title')}`}</Text>
          </Pressable>
        )}
      </View>
    </View>

    {(onOpenAccount !== undefined || onOpenLeaderboard !== undefined) && (
      <View style={styles.quickBar}>
        {onOpenAccount !== undefined && (
          <Pressable
            testID="menu-account"
            accessibilityRole="button"
            accessibilityLabel={t('menu.account')}
            onPress={onOpenAccount}
            style={[styles.quickButton, authenticatedEmail !== undefined && styles.quickButtonConnected]}
          >
            <Text numberOfLines={1} style={[styles.quickText, authenticatedEmail !== undefined && styles.quickTextConnected]}>
              {authenticatedEmail !== undefined ? `● ${authenticatedEmail}` : `👤 ${t('menu.account')}`}
            </Text>
          </Pressable>
        )}
        {onOpenLeaderboard !== undefined && (
          <Pressable
            testID="menu-leaderboard"
            accessibilityRole="button"
            accessibilityLabel={t('menu.leaderboard')}
            onPress={onOpenLeaderboard}
            style={[styles.quickButton, styles.quickButtonRanking]}
          >
            <Text style={[styles.quickText, styles.quickTextRanking]}>{`🏆 ${t('menu.leaderboard')}`}</Text>
          </Pressable>
        )}
      </View>
    )}

    <View style={styles.cards}>
      {gameIds.map((gameId, index) => {
        const accent = CARD_ACCENTS[index % CARD_ACCENTS.length] ?? '#1e88e5';
        return (
          <Pressable
            key={gameId}
            testID={`menu-${gameId}`}
            accessibilityRole="button"
            accessibilityLabel={t(`game.${gameId}`)}
            onPress={() => onPick(gameId)}
            style={[styles.card, { borderLeftColor: accent }]}
          >
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle}>{t(`game.${gameId}`)}</Text>
              <Text style={styles.cardBlurb}>{t(`game.${gameId}.blurb`)}</Text>
              {best?.[gameId] !== undefined && (
                <View style={styles.bestPill}>
                  <Text testID={`menu-best-${gameId}`} style={styles.cardBest}>
                    {`${t('menu.best')} ${best[gameId]}`}
                  </Text>
                </View>
              )}
            </View>
            <Text style={[styles.chevron, { color: accent }]}>›</Text>
          </Pressable>
        );
      })}
    </View>
  </ScrollView>
);

const styles = StyleSheet.create({
  screen: { padding: 20, gap: 16, backgroundColor: '#eef2f7', flexGrow: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  brandBlock: { flex: 1, gap: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end', flexShrink: 1 },
  title: { fontSize: 27, fontWeight: '800', color: '#0f172a' },
  subtitle: { fontSize: 15, fontWeight: '500', color: '#64748b' },
  chipButton: {
    minHeight: 42,
    paddingHorizontal: 13,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    justifyContent: 'center',
  },
  chipText: { fontSize: 14, fontWeight: '700', color: '#1e293b' },
  quickBar: { flexDirection: 'row', gap: 10 },
  quickButton: {
    flex: 1,
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#dde4ee',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0f172a',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  quickButtonConnected: { backgroundColor: '#eff6ff', borderColor: '#93c5fd' },
  quickButtonRanking: { backgroundColor: '#fffbeb', borderColor: '#fde68a' },
  quickText: { fontSize: 15, fontWeight: '700', color: '#1e293b' },
  quickTextConnected: { color: '#1d4ed8' },
  quickTextRanking: { color: '#b45309' },
  cards: { gap: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 18,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#dde4ee',
    borderLeftWidth: 6,
    gap: 12,
    shadowColor: '#0f172a',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  cardBody: { flex: 1, gap: 5 },
  cardTitle: { fontSize: 20, fontWeight: '800', color: '#0f172a' },
  cardBlurb: { fontSize: 14, color: '#64748b', lineHeight: 20 },
  bestPill: {
    alignSelf: 'flex-start',
    marginTop: 4,
    backgroundColor: '#fef3c7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  cardBest: { fontSize: 13, fontWeight: '800', color: '#b45309' },
  chevron: { fontSize: 28, fontWeight: '700' },
});
