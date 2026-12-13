import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { HexDirection } from '../../../domain/geometry/HexCoord';

const ARROWS: Readonly<Record<HexDirection, string>> = { NW: '↖', NE: '↗', W: '←', E: '→', SW: '↙', SE: '↘' };

export interface DirectionPadProps {
  readonly directions: readonly HexDirection[];
  readonly onDirection: (direction: HexDirection) => void;
  readonly label: (direction: HexDirection) => string;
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, maxWidth: 220, alignSelf: 'center' },
  button: { width: 100, height: 48, borderRadius: 12, backgroundColor: '#e8ebf0', alignItems: 'center', justifyContent: 'center' },
  arrow: { fontSize: 24, color: '#1f2933' },
});
