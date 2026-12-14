import { memo } from 'react';
import { Circle, G, Polygon, Text as SvgText } from 'react-native-svg';
import type { CellVisual } from '../../../adapters/presenters/CellVisual';
import type { HexCoord } from '../../../domain/geometry/HexCoord';
import { toKey } from '../../../domain/geometry/HexCoord';
import { type BoardTheme, resolveColor } from './boardTheme';
import { hexCorners, type Point } from './hexLayout';

/** Draw up to 10 visible layers so full Hexa Sort stacks visibly tower as they approach 10. */
export const MAX_VISIBLE_LAYERS = 10;

interface HexCellProps {
  readonly coord: HexCoord;
  readonly visual: CellVisual;
  readonly center: Point;
  readonly size: number;
  readonly theme: BoardTheme;
  readonly onPress: (coord: HexCoord) => void;
}

const toPoints = (corners: readonly Point[]): string => corners.map(c => `${c.x},${c.y}`).join(' ');

/** Presentational component: draws one cell (empty, fill or 3D-layered stack) and reports a press. */
const HexCellView = ({ coord, visual, center, size, theme, onPress }: HexCellProps) => {
  const key = toKey(coord);
  const emphasis = visual.emphasis && visual.emphasis !== 'none' ? visual.emphasis : undefined;
  const isPreview = emphasis === 'preview';
  const isInvalid = emphasis === 'invalid';
  const fill = visual.kind === 'fill' ? resolveColor(theme, visual.color) : theme.emptyFill;
  const layers = visual.kind === 'stack' ? visual.layers.slice(-MAX_VISIBLE_LAYERS) : [];
  const layerStep = size * 0.11;
  const stackBaseY = center.y + size * 0.28;
  const label = visual.kind === 'empty' ? undefined : visual.label;
  const outerPoints = toPoints(hexCorners(center, size * 0.95));
  const topLayerY = layers.length > 0 ? stackBaseY - (layers.length - 1) * layerStep : center.y;

  return (
    <G testID={`hex-cell-${key}`} onPress={() => onPress(coord)}>
      <Polygon
        testID={`hex-poly-${key}`}
        points={outerPoints}
        fill={fill}
        fillOpacity={isPreview && visual.kind === 'fill' ? 0.72 : 1}
        stroke={emphasis ? theme.emphasis[emphasis] : theme.stroke}
        strokeWidth={isPreview || isInvalid ? size * 0.15 : emphasis ? size * 0.12 : size * 0.04}
      />
      {visual.kind === 'empty' && (
        <Polygon testID={`hex-well-${key}`} points={toPoints(hexCorners({ x: center.x, y: center.y + size * 0.05 }, size * 0.82))} fill={theme.wellFill} />
      )}
      {layers.map((token, i) => {
        const layerY = stackBaseY - i * layerStep;
        const layerCenter = { x: center.x, y: layerY };
        const shadowCenter = { x: center.x, y: layerY + size * 0.075 };
        return (
          <G key={i}>
            <Polygon
              points={toPoints(hexCorners(shadowCenter, size * 0.64))}
              fill="rgba(15, 23, 42, 0.28)"
              fillOpacity={isPreview ? 0.45 : 1}
            />
            <Polygon
              testID={`hex-layer-${key}-${i}`}
              points={toPoints(hexCorners(layerCenter, size * 0.64))}
              fill={resolveColor(theme, token)}
              fillOpacity={isPreview ? 0.8 : 1}
              stroke={isPreview ? theme.emphasis.preview : 'rgba(255, 255, 255, 0.72)'}
              strokeWidth={size * 0.045}
            />
          </G>
        );
      })}
      {isInvalid && (
        <Polygon
          testID={`hex-invalid-overlay-${key}`}
          points={outerPoints}
          fill={theme.emphasis.invalid}
          fillOpacity={0.22}
          stroke={theme.emphasis.invalid}
          strokeWidth={size * 0.15}
        />
      )}
      {label !== undefined && visual.kind === 'stack' && (
        <G>
          <Circle cx={center.x} cy={topLayerY} r={size * 0.34} fill="rgba(15, 23, 42, 0.74)" />
          <SvgText
            testID={`hex-label-${key}`}
            x={center.x}
            y={topLayerY + size * 0.15}
            fontSize={size * 0.42}
            fontWeight="bold"
            fill="#ffffff"
            textAnchor="middle"
          >
            {label}
          </SvgText>
        </G>
      )}
      {label !== undefined && visual.kind !== 'stack' && (
        <SvgText
          testID={`hex-label-${key}`}
          x={center.x}
          y={center.y + size * 0.18}
          fontSize={size * 0.5}
          fontWeight="bold"
          fill={theme.label}
          textAnchor="middle"
        >
          {label}
        </SvgText>
      )}
    </G>
  );
};

export const HexCell = memo(HexCellView);
