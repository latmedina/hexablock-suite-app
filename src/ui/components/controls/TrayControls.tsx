import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { MiniBoardView } from '../../../adapters/input/InputAdapter';
import { DraggableSlot } from './DraggableSlot';
import { MiniBoard } from './MiniBoard';

export interface TrayControlsProps {
  readonly items: ReadonlyArray<MiniBoardView | null>;
  readonly selected: number | null;
  readonly onSelect: (index: number) => void;
  readonly label: (index: number) => string;
  /** When present, a rotate button acts on the selected item (Hexa Fit). */
  readonly rotate?: { readonly text: string; readonly onRotate: () => void };
  /** Optional drag gesture handlers (UI-03 / #44) for dragging pieces directly onto the board. */
  readonly draggingIndex?: number | null;
  readonly onDragStart?: (index: number, pageX: number, pageY: number) => void;
  readonly onDragMove?: (index: number, pageX: number, pageY: number) => void;
  readonly onDragEnd?: (index: number, pageX: number, pageY: number) => void;
  readonly onDragCancel?: () => void;
}

/** Pick or drag one piece of the tray; a used slot stays as an empty, disabled box. */
export const TrayControls = ({
  items,
  selected,
  onSelect,
  label,
  rotate,
  draggingIndex = null,
  onDragStart,
  onDragMove,
  onDragEnd,
  onDragCancel,
}: TrayControlsProps) => (
  <View style={styles.wrap}>
    <View style={styles.row}>
      {items.map((item, index) => (
        <DraggableSlot
          key={index}
          disabled={item === null}
          {...(onDragStart !== undefined ? { onDragStart: (x, y) => onDragStart(index, x, y) } : {})}
          {...(onDragMove !== undefined ? { onDragMove: (x, y) => onDragMove(index, x, y) } : {})}
          {...(onDragEnd !== undefined ? { onDragEnd: (x, y) => onDragEnd(index, x, y) } : {})}
          {...(onDragCancel !== undefined ? { onDragCancel } : {})}
        >
          <Pressable
            testID={`tray-item-${index}`}
            accessibilityRole="button"
            accessibilityLabel={label(index)}
            accessibilityState={{ selected: selected === index, disabled: item === null }}
            disabled={item === null}
            onPress={() => onSelect(index)}
            style={[
              styles.slot,
              selected === index && styles.selected,
              item === null && styles.used,
              draggingIndex === index && styles.dragging,
            ]}
          >
            {item !== null && <MiniBoard board={item} />}
          </Pressable>
        </DraggableSlot>
      ))}
    </View>
    {rotate !== undefined && (
      <Pressable
        testID="tray-rotate"
        accessibilityRole="button"
        disabled={selected === null}
        onPress={rotate.onRotate}
        style={[styles.rotate, selected === null && styles.used]}
      >
        <Text style={styles.rotateText}>{`⟳ ${rotate.text}`}</Text>
      </Pressable>
    )}
  </View>
);

const styles = StyleSheet.create({
  wrap: { gap: 10, alignItems: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
  rotate: { minHeight: 44, paddingHorizontal: 18, borderRadius: 12, backgroundColor: '#1f2933', justifyContent: 'center' },
  rotateText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  slot: { width: 76, height: 76, borderRadius: 14, borderWidth: 2, borderColor: '#c5cad3', alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff' },
  selected: { borderColor: '#ffb300', borderWidth: 3 },
  dragging: { opacity: 0.35, borderStyle: 'dashed' },
  used: { opacity: 0.3 },
});
