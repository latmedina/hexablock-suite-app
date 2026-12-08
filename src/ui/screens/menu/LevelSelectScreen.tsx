import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export interface LevelSelectScreenProps {
  readonly gameId: string;
  /** Level ids in play order; the button shows the 1-based position. */
  readonly levelIds: readonly string[];
  readonly t: (key: string) => string;
  readonly onPick: (index: number) => void;
  readonly onBack: () => void;
}

/** Level grid for level games (Hexa Fit, Hexa Sort). Locks and stars come with the progress screen. */
export const LevelSelectScreen = ({ gameId, levelIds, t, onPick, onBack }: LevelSelectScreenProps) => (
  <ScrollView contentContainerStyle={styles.screen}>
    <View style={styles.header}>
      <Pressable testID="levels-back" accessibilityRole="button" onPress={onBack} style={styles.back}>
        <Text style={styles.backText}>{t('game.exit')}</Text>
      </Pressable>
      <Text style={styles.title}>{t(`game.${gameId}`)}</Text>
    </View>
    <Text style={styles.subtitle}>{t('levels.choose')}</Text>
    <View style={styles.grid}>
      {levelIds.map((levelId, index) => (
        <Pressable
          key={levelId}
          testID={`level-${levelId}`}
          accessibilityRole="button"
          accessibilityLabel={`${t('levels.level')} ${index + 1}`}
          onPress={() => onPick(index)}
          style={styles.level}
        >
          <Text style={styles.levelText}>{index + 1}</Text>
        </Pressable>
      ))}
    </View>
  </ScrollView>
);

const styles = StyleSheet.create({
  screen: { padding: 20, gap: 14, backgroundColor: '#f4f6fa', flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#1f2933', justifyContent: 'center' },
  backText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  title: { fontSize: 26, fontWeight: '800', color: '#1f2933' },
  subtitle: { fontSize: 16, color: '#5b6573' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  level: { width: 64, height: 64, borderRadius: 16, backgroundColor: '#ffffff', borderWidth: 2, borderColor: '#c5cad3', alignItems: 'center', justifyContent: 'center' },
  levelText: { fontSize: 22, fontWeight: '700', color: '#1f2933' },
});
