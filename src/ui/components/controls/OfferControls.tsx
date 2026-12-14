import { StyleSheet, Text, View } from 'react-native';
import type { MiniBoardView } from '../../../adapters/input/InputAdapter';
import { DraggableSlot } from './DraggableSlot';
import { MiniBoard } from './MiniBoard';

export interface OfferControlsProps {
  readonly item: MiniBoardView;
  readonly caption: string;
  /** Optional one-line reminder of how the game works. */
  readonly rules?: string;
  readonly dragging?: boolean;
  readonly onDragStart?: (pageX: number, pageY: number) => void;
  readonly onDragMove?: (pageX: number, pageY: number) => void;
  readonly onDragEnd?: (pageX: number, pageY: number) => void;
  readonly onDragCancel?: () => void;
}

/** Shows the one item the game offers next (Hexa Sort stack); drag it onto a board cell or tap a cell. */
export const OfferControls = ({
  item,
  caption,
  rules,
  dragging = false,
  onDragStart,
  onDragMove,
  onDragEnd,
  onDragCancel,
}: OfferControlsProps) => (
  <View style={styles.column}>
    <View style={styles.row} testID="offer-item">
      <DraggableSlot
        {...(onDragStart !== undefined ? { onDragStart } : {})}
        {...(onDragMove !== undefined ? { onDragMove } : {})}
        {...(onDragEnd !== undefined ? { onDragEnd } : {})}
        {...(onDragCancel !== undefined ? { onDragCancel } : {})}
      >
        <View style={[styles.badge, dragging && styles.dragging]}>
          <MiniBoard board={item} size={92} />
        </View>
      </DraggableSlot>
      <Text style={styles.caption}>{caption}</Text>
    </View>
    {rules !== undefined && (
      <Text testID="offer-rules" style={styles.rules}>
        {rules}
      </Text>
    )}
  </View>
);

const styles = StyleSheet.create({
  column: { alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  badge: {
    width: 104,
    height: 104,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dragging: { opacity: 0.3, borderStyle: 'dashed' },
  caption: { fontSize: 14, fontWeight: '600', color: '#475569', flexShrink: 1 },
  rules: { fontSize: 13, lineHeight: 18, color: '#5b6573', textAlign: 'center' },
});
