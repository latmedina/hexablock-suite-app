import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export interface GameMenuScreenProps {
  /** Game ids registered in the catalog, in menu order. A new game appears with no change here. */
  readonly gameIds: readonly string[];
  readonly t: (key: string) => string;
  readonly onPick: (gameId: string) => void;
  readonly onToggleLanguage: () => void;
}

/** First screen: one card per registered game, plus the language switch (UI-01, I18N-01). */
export const GameMenuScreen = ({ gameIds, t, onPick, onToggleLanguage }: GameMenuScreenProps) => (
  <ScrollView contentContainerStyle={styles.screen}>
    <View style={styles.header}>
      <View>
        <Text style={styles.title}>{t('app.title')}</Text>
        <Text style={styles.subtitle}>{t('app.subtitle')}</Text>
      </View>
      <Pressable testID="menu-language" accessibilityRole="button" onPress={onToggleLanguage} style={styles.language}>
        <Text style={styles.languageText}>{t('app.language')}</Text>
      </Pressable>
    </View>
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
      </Pressable>
    ))}
  </ScrollView>
);

const styles = StyleSheet.create({
  screen: { padding: 20, gap: 14, backgroundColor: '#f4f6fa', flexGrow: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  title: { fontSize: 30, fontWeight: '800', color: '#1f2933' },
  subtitle: { fontSize: 16, color: '#5b6573' },
  language: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, borderWidth: 2, borderColor: '#c5cad3', justifyContent: 'center' },
  languageText: { fontSize: 15, fontWeight: '600', color: '#1f2933' },
  card: { padding: 18, borderRadius: 18, backgroundColor: '#ffffff', borderWidth: 2, borderColor: '#e1e5ec', gap: 4 },
  cardTitle: { fontSize: 20, fontWeight: '700', color: '#1f2933' },
  cardBlurb: { fontSize: 15, color: '#5b6573' },
});
