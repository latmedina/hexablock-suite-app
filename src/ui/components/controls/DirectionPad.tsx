import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BoardDirection } from '../../../adapters/input/InputAdapter';

const ARROWS: Readonly<Record<BoardDirection, string>> = { NW: '↖', NE: '↗', W: '←', E: '→', SW: '↙', SE: '↘' };

export interface DirectionPadProps {
  readonly directions: readonly BoardDirection[];
  readonly onDirection: (direction: BoardDirection) => void;
  readonly label: (direction: BoardDirection) => string;
}

/** Six slide buttons in two columns (NW NE / W E / SW SE). Arrows are symbols, not text. */
export const DirectionPad = ({ directions, onDirection, label }: DirectionPadProps) => (
  <View style={styles.grid}>
    {directions.map(direction => (
      <Pressable
        key={direction}
        testID={`direction-${direction}`}
        accessibilityRole="button"
        accessibilityLabel={label(direction)}
        onPress={() => onDirection(direction)}
        style={styles.button}
      >
        <Text style={styles.arrow}>{ARROWS[direction]}</Text>
      </Pressable>
    ))}
  </View>
);

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, maxWidth: 224, alignSelf: 'center' },
  button: {
    width: 102,
    height: 46,
    borderRadius: 13,
    backgroundColor: '#f1f5f9',
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrow: { fontSize: 23, color: '#0f172a', fontWeight: '700' },
});
