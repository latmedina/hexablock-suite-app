import { StyleSheet, Text, View } from 'react-native';
import type { MiniBoardView } from '../../../adapters/input/InputAdapter';
import { MiniBoard } from './MiniBoard';

/** Shows the one item the game offers next (Hexa Sort stack); the player presses a board cell. */
export const OfferControls = ({ item, caption }: { readonly item: MiniBoardView; readonly caption: string }) => (
  <View style={styles.row} testID="offer-item">
    <MiniBoard board={item} size={64} />
    <Text style={styles.caption}>{caption}</Text>
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  caption: { fontSize: 16, color: '#3e4651' },
});
