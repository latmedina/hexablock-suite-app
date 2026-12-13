import { View } from 'react-native';
import type { MiniBoardView } from '../../../adapters/input/InputAdapter';
import { BoardRenderer } from '../board';

const noop = (): void => undefined;

/** A tray piece or an offered stack, drawn by the same BoardRenderer as the main board. */
export const MiniBoard = ({ board, size = 56 }: { readonly board: MiniBoardView; readonly size?: number }) => (
  <View style={{ width: size, height: size }} pointerEvents="none">
    <BoardRenderer viewModel={board} onCellPress={noop} />
  </View>
);
