import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

/** What the grid knows about one level (GetGameProgressUseCase); missing = open, not played. */
export interface LevelTileStatus {
  readonly completed: boolean;
  readonly unlocked: boolean;
  readonly stars?: number;
}

export interface LevelSelectScreenProps {
  readonly gameId: string;
  /** Level ids in play order; the button shows the 1-based position. */
  readonly levelIds: readonly string[];
  /** Progress per level id; without it every level is open (first launch, tests). */
  readonly status?: Readonly<Record<string, LevelTileStatus>>;
  readonly t: (key: string) => string;
  readonly onPick: (index: number) => void;
  readonly onBack: () => void;
}

const OPEN: LevelTileStatus = { completed: false, unlocked: true };

/** Level grid for level games (Hexa Fit, Hexa Sort): progress, stars and locked levels (UI-01). */
export const LevelSelectScreen = ({ gameId, levelIds, status, t, onPick, onBack }: LevelSelectScreenProps) => {
  const done = levelIds.filter(id => status?.[id]?.completed === true).length;
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.header}>
        <Pressable testID="levels-back" accessibilityRole="button" onPress={onBack} style={styles.back}>
          <Text style={styles.backText}>{t('game.exit')}</Text>
        </Pressable>
        <Text style={styles.title}>{t(`game.${gameId}`)}</Text>
      </View>
      <Text style={styles.subtitle}>{t('levels.choose')}</Text>
      <View style={styles.progressRow}>
        <Text testID="levels-progress" style={styles.progressText}>
          {`${t('levels.completed')} ${done}/${levelIds.length}`}
        </Text>
        <View style={styles.bar}>
          <View style={[styles.fill, { width: `${levelIds.length === 0 ? 0 : (done / levelIds.length) * 100}%` }]} />
        </View>
      </View>
      <View style={styles.grid}>
        {levelIds.map((levelId, index) => {
          const tile = status?.[levelId] ?? OPEN;
          const stars = tile.stars ?? (tile.completed ? 1 : 0);
          return (
            <Pressable
              key={levelId}
              testID={`level-${levelId}`}
              accessibilityRole="button"
              accessibilityLabel={`${t('levels.level')} ${index + 1}${tile.unlocked ? '' : `, ${t('levels.locked')}`}`}
              accessibilityState={{ disabled: !tile.unlocked }}
              disabled={!tile.unlocked}
              onPress={() => onPick(index)}
              style={[styles.level, tile.completed && styles.completed, !tile.unlocked && styles.locked]}
            >
              <Text style={styles.levelText}>{tile.unlocked ? index + 1 : '🔒'}</Text>
              {tile.unlocked && (
                <Text testID={`level-stars-${levelId}`} style={styles.stars}>
                  {'★'.repeat(stars) + '☆'.repeat(Math.max(0, 3 - stars))}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { padding: 20, gap: 14, backgroundColor: '#f4f6fa', flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#1f2933', justifyContent: 'center' },
  backText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  title: { fontSize: 26, fontWeight: '800', color: '#1f2933' },
  subtitle: { fontSize: 16, color: '#5b6573' },
  progressRow: { gap: 6 },
  progressText: { fontSize: 15, fontWeight: '600', color: '#1f2933' },
  bar: { height: 8, borderRadius: 4, backgroundColor: '#e1e5ec', overflow: 'hidden' },
  fill: { height: 8, backgroundColor: '#ffb300' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  level: { width: 72, height: 72, borderRadius: 16, backgroundColor: '#ffffff', borderWidth: 2, borderColor: '#c5cad3', alignItems: 'center', justifyContent: 'center', gap: 2 },
  completed: { borderColor: '#ffb300' },
  locked: { backgroundColor: '#e8ebf0', borderColor: '#e8ebf0' },
  levelText: { fontSize: 22, fontWeight: '700', color: '#1f2933' },
  stars: { fontSize: 12, color: '#d18b00', letterSpacing: 1 },
});
