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
  /** Signed-in email shown on the account button when authenticated. */
  readonly authenticatedEmail?: string;
  /** Best score per endless game id, shown on its card. */
  readonly best?: Readonly<Record<string, number>>;
}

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
      <View>
        <Text style={styles.title}>{t('app.title')}</Text>
        <Text style={styles.subtitle}>{t('app.subtitle')}</Text>
      </View>
      <View style={styles.actions}>
        <Pressable testID="menu-language" accessibilityRole="button" onPress={onToggleLanguage} style={styles.language}>
          <Text style={styles.languageText}>{t('app.language')}</Text>
        </Pressable>
        {onOpenSettings !== undefined && (
          <Pressable testID="menu-settings" accessibilityRole="button" accessibilityLabel={t('settings.title')} onPress={onOpenSettings} style={styles.language}>
            <Text style={styles.languageText}>{`⚙ ${t('settings.title')}`}</Text>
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
            style={styles.quickButton}
          >
            <Text numberOfLines={1} style={styles.quickText}>
              {authenticatedEmail !== undefined ? `● ${authenticatedEmail}` : t('menu.account')}
            </Text>
          </Pressable>
        )}
        {onOpenLeaderboard !== undefined && (
          <Pressable
            testID="menu-leaderboard"
            accessibilityRole="button"
            accessibilityLabel={t('menu.leaderboard')}
            onPress={onOpenLeaderboard}
            style={styles.quickButton}
          >
            <Text style={styles.quickText}>{t('menu.leaderboard')}</Text>
          </Pressable>
        )}
      </View>
    )}
    {gameIds.map(gameId => (
      <Pressable
        key={gameId}
        testID={`menu-${gameId}`}
        accessibilityRole="button"
        accessibilityLabel={t(`game.${gameId}`)}
        onPress={() => onPick(gameId)}
        style={styles.card}
      >
        <Text style={styles.cardTitle}>{t(`game.${gameId}`)}</Text>
        <Text style={styles.cardBlurb}>{t(`game.${gameId}.blurb`)}</Text>
        {best?.[gameId] !== undefined && (
          <Text testID={`menu-best-${gameId}`} style={styles.cardBest}>{`${t('menu.best')} ${best[gameId]}`}</Text>
        )}
      </Pressable>
    ))}
  </ScrollView>
);

const styles = StyleSheet.create({
  screen: { padding: 20, gap: 14, backgroundColor: '#f4f6fa', flexGrow: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end', flexShrink: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  title: { fontSize: 30, fontWeight: '800', color: '#1f2933' },
  subtitle: { fontSize: 16, color: '#5b6573' },
  language: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, borderWidth: 2, borderColor: '#c5cad3', justifyContent: 'center' },
  languageText: { fontSize: 15, fontWeight: '600', color: '#1f2933' },
  quickBar: { flexDirection: 'row', gap: 10 },
  quickButton: { flex: 1, minHeight: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#ffffff', borderWidth: 2, borderColor: '#d0d7e2', alignItems: 'center', justifyContent: 'center' },
  quickText: { fontSize: 15, fontWeight: '600', color: '#1f2933' },
  card: { padding: 18, borderRadius: 18, backgroundColor: '#ffffff', borderWidth: 2, borderColor: '#e1e5ec', gap: 4 },
  cardTitle: { fontSize: 20, fontWeight: '700', color: '#1f2933' },
  cardBlurb: { fontSize: 15, color: '#5b6573' },
  cardBest: { fontSize: 14, fontWeight: '700', color: '#d18b00' },
});
