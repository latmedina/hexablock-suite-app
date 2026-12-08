import { Pressable, StyleSheet, View } from 'react-native';
import type { MiniBoardView } from '../../../adapters/input/InputAdapter';
import { MiniBoard } from './MiniBoard';

export interface TrayControlsProps {
  readonly items: ReadonlyArray<MiniBoardView | null>;
  readonly selected: number | null;
  readonly onSelect: (index: number) => void;
  readonly label: (index: number) => string;
}

/** Pick one piece of the tray; a used slot stays as an empty, disabled box. */
export const TrayControls = ({ items, selected, onSelect, label }: TrayControlsProps) => (
  <View style={styles.row}>
    {items.map((item, index) => (
      <Pressable
        key={index}
        testID={`tray-item-${index}`}
        accessibilityRole="button"
        accessibilityLabel={label(index)}
        accessibilityState={{ selected: selected === index, disabled: item === null }}
        disabled={item === null}
        onPress={() => onSelect(index)}
        style={[styles.slot, selected === index && styles.selected, item === null && styles.used]}
      >
        {item !== null && <MiniBoard board={item} />}
      </Pressable>
    ))}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  slot: { width: 76, height: 76, borderRadius: 14, borderWidth: 2, borderColor: '#c5cad3', alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff' },
  selected: { borderColor: '#ffb300', borderWidth: 3 },
  used: { opacity: 0.3 },
});
