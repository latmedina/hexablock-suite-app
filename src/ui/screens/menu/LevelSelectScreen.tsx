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

/** Level grid for level games (Hexa Fit, Hexa Sort): progress, stars/checks and locked levels (UI-01). */
export const LevelSelectScreen = ({ gameId, levelIds, status, t, onPick, onBack }: LevelSelectScreenProps) => {
  const done = levelIds.filter(id => status?.[id]?.completed === true).length;
  const pct = levelIds.length === 0 ? 0 : (done / levelIds.length) * 100;

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.header}>
        <Pressable testID="levels-back" accessibilityRole="button" onPress={onBack} style={styles.back}>
          <Text style={styles.backText}>{t('game.exit')}</Text>
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title}>{t(`game.${gameId}`)}</Text>
          <Text style={styles.subtitle}>{t('levels.choose')}</Text>
        </View>
      </View>

      <View style={styles.progressCard}>
        <View style={styles.progressHeader}>
          <Text testID="levels-progress" style={styles.progressText}>
            {`${t('levels.completed')} ${done}/${levelIds.length}`}
          </Text>
          <Text style={styles.progressPct}>{`${Math.round(pct)}%`}</Text>
        </View>
        <View style={styles.bar}>
          <View style={[styles.fill, { width: `${pct}%` }]} />
        </View>
      </View>

      <View style={styles.grid}>
        {levelIds.map((levelId, index) => {
          const tile = status?.[levelId] ?? OPEN;
          const isCurrent = tile.unlocked && !tile.completed;
          return (
            <Pressable
              key={levelId}
              testID={`level-${levelId}`}
              accessibilityRole="button"
              accessibilityLabel={`${t('levels.level')} ${index + 1}${tile.unlocked ? '' : `, ${t('levels.locked')}`}`}
              accessibilityState={{ disabled: !tile.unlocked }}
              disabled={!tile.unlocked}
              onPress={() => onPick(index)}
              style={[
                styles.level,
                tile.completed && styles.completed,
                isCurrent && styles.current,
                !tile.unlocked && styles.locked,
              ]}
            >
              <Text style={[styles.levelText, !tile.unlocked && styles.lockedIcon]}>
                {tile.unlocked ? index + 1 : '🔒'}
              </Text>
              {tile.unlocked && tile.stars !== undefined && (
                <Text testID={`level-stars-${levelId}`} style={styles.stars}>
                  {'★'.repeat(tile.stars) + '☆'.repeat(Math.max(0, 3 - tile.stars))}
                </Text>
              )}
              {tile.unlocked && tile.stars === undefined && tile.completed && (
                <Text testID={`level-done-${levelId}`} style={styles.doneCheck}>
                  ✓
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
  screen: { padding: 20, gap: 16, backgroundColor: '#eef2f7', flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerText: { flex: 1, gap: 2 },
  back: { minHeight: 44, paddingHorizontal: 15, borderRadius: 13, backgroundColor: '#1e293b', justifyContent: 'center' },
  backText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  title: { fontSize: 25, fontWeight: '800', color: '#0f172a' },
  subtitle: { fontSize: 14, color: '#64748b', fontWeight: '500' },
  progressCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    gap: 10,
    borderWidth: 1.5,
    borderColor: '#dde4ee',
    shadowColor: '#0f172a',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressText: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  progressPct: { fontSize: 14, fontWeight: '800', color: '#1e88e5' },
  bar: { height: 10, borderRadius: 5, backgroundColor: '#e2e8f0', overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5, backgroundColor: '#f59e0b' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'flex-start' },
  level: {
    width: 74,
    height: 76,
    borderRadius: 18,
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    shadowColor: '#0f172a',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  current: { borderColor: '#1e88e5', backgroundColor: '#f0f7ff' },
  completed: { borderColor: '#f59e0b', backgroundColor: '#fffbeb' },
  locked: { backgroundColor: '#e2e8f0', borderColor: '#e2e8f0', elevation: 0, shadowOpacity: 0 },
  levelText: { fontSize: 22, fontWeight: '800', color: '#0f172a' },
  lockedIcon: { fontSize: 20 },
  stars: { fontSize: 12, color: '#d97706', letterSpacing: 1 },
  doneCheck: { fontSize: 14, fontWeight: '800', color: '#16a34a' },
});
