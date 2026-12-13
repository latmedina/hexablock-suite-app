import { useMemo } from 'react';
import Svg from 'react-native-svg';
import type { BoardViewModel } from '../../../adapters/presenters/CellVisual';
import type { HexCoord } from '../../../domain/geometry/HexCoord';
import { toKey } from '../../../domain/geometry/HexCoord';
import { type BoardTheme, defaultBoardTheme } from './boardTheme';
import { HexCell } from './HexCell';
import { boardBounds, hexToPixel } from './hexLayout';

export interface BoardRendererProps {
  /** The only game data the renderer receives (render-contract-v1). */
  readonly viewModel: BoardViewModel;
  /** Called with the axial coordinate of the cell that the player pressed. */
  readonly onCellPress: (coord: HexCoord) => void;
  /** Distance from a hex center to a corner, in SVG units. The SVG scales to its container. */
  readonly cellSize?: number;
  readonly theme?: BoardTheme;
}

/**
 * The one generic board renderer for every variant. It draws the cells of the view model
 * with a pointy-top layout and never imports a variant. A cell outside the shape is not
 * in the view model, so the renderer does not draw it.
 */
export const BoardRenderer = ({ viewModel, onCellPress, cellSize = 32, theme = defaultBoardTheme }: BoardRendererProps) => {
  const bounds = useMemo(() => boardBounds(viewModel.cells.map(c => c.coord), cellSize), [viewModel, cellSize]);

  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={`${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}`}
      preserveAspectRatio="xMidYMid meet"
    >
      {viewModel.cells.map(({ coord, visual }) => (
        <HexCell
          key={toKey(coord)}
          coord={coord}
          visual={visual}
          center={hexToPixel(coord, cellSize)}
          size={cellSize}
          theme={theme}
          onPress={onCellPress}
        />
      ))}
    </Svg>
  );
};
