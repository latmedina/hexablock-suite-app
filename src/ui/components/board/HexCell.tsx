import { memo } from 'react';
import { G, Polygon, Text as SvgText } from 'react-native-svg';
import type { CellVisual } from '../../../adapters/presenters/CellVisual';
import type { HexCoord } from '../../../domain/geometry/HexCoord';
import { toKey } from '../../../domain/geometry/HexCoord';
import { type BoardTheme, resolveColor } from './boardTheme';
import { hexCorners, type Point } from './hexLayout';

/** The renderer draws only the top layers of a high stack, so the stack stays inside its cell. */
export const MAX_VISIBLE_LAYERS = 6;

interface HexCellProps {
  readonly coord: HexCoord;
  readonly visual: CellVisual;
  readonly center: Point;
  readonly size: number;
  readonly theme: BoardTheme;
  readonly onPress: (coord: HexCoord) => void;
}

const toPoints = (corners: readonly Point[]): string => corners.map(c => `${c.x},${c.y}`).join(' ');

/** Presentational component: draws one cell (empty, fill or stack) and reports a press on it. */
const HexCellView = ({ coord, visual, center, size, theme, onPress }: HexCellProps) => {
  const key = toKey(coord);
  const emphasis = visual.emphasis && visual.emphasis !== 'none' ? visual.emphasis : undefined;
  const fill = visual.kind === 'fill' ? resolveColor(theme, visual.color) : theme.emptyFill;
  const layers = visual.kind === 'stack' ? visual.layers.slice(-MAX_VISIBLE_LAYERS) : [];
  const layerStep = size * 0.12;
  const label = visual.kind === 'empty' ? undefined : visual.label;

  return (
    <G testID={`hex-cell-${key}`} onPress={() => onPress(coord)}>
      <Polygon
        points={toPoints(hexCorners(center, size * 0.95))}
        fill={fill}
        stroke={emphasis ? theme.emphasis[emphasis] : theme.stroke}
        strokeWidth={emphasis ? size * 0.12 : size * 0.04}
      />
      {layers.map((token, i) => (
        <Polygon
          key={i}
          testID={`hex-layer-${key}-${i}`}
          points={toPoints(hexCorners({ x: center.x, y: center.y + layerStep * (layers.length / 2 - i) }, size * 0.6))}
          fill={resolveColor(theme, token)}
          stroke={theme.stroke}
          strokeWidth={size * 0.03}
        />
      ))}
      {label !== undefined && (
        <SvgText testID={`hex-label-${key}`} x={center.x} y={center.y + size * 0.18} fontSize={size * 0.5} fontWeight="bold" fill={theme.label} textAnchor="middle">
          {label}
        </SvgText>
      )}
    </G>
  );
};

export const HexCell = memo(HexCellView);
