import { memo } from 'react';
import { Circle, G, Polygon, Text as SvgText } from 'react-native-svg';
import type { BoardCoord, CellVisual } from '../../../adapters/presenters/CellVisual';
import { coordKey } from '../../../adapters/presenters/CellVisual';
import { type BoardTheme, resolveColor } from './boardTheme';
import { hexCorners, type Point } from './hexLayout';

/** Draw up to 10 visible layers so full Hexa Sort stacks visibly tower as they approach 10. */
export const MAX_VISIBLE_LAYERS = 10;

/** Chip radius ratio relative to outer cell size (`0.95` outer hex), leaving clean headroom for tall stacks. */
export const STACK_CHIP_RADIUS_RATIO = 0.56;

const STACK_SHADOW_OFFSET_RATIO = 0.05;
const IDEAL_LAYER_STEP_RATIO = 0.095;
/** Maximum vertical span from bottom to top layer center so even a 10-tile tower stays strictly inside `±0.95 * size`. */
const MAX_STACK_SPAN_RATIO = 0.65;

export interface StackMetrics {
  readonly chipRadius: number;
  readonly shadowOffset: number;
  readonly layerStep: number;
  /** Offset from cell `center.y` to the bottom visible layer center (positive = down). */
  readonly baseOffsetY: number;
  /** Offset from cell `center.y` to the top visible layer center. */
  readonly topOffsetY: number;
}

/**
 * Computes 3D stack chip spacing and vertical centering for any stack height.
 * Compresses `layerStep` smoothly once a stack grows tall so chips never overflow the hex cell,
 * never overlap neighbouring cells, and never clip at the top SVG edge.
 */
export const computeStackMetrics = (layerCount: number, size: number): StackMetrics => {
  const count = Math.max(0, Math.min(layerCount, MAX_VISIBLE_LAYERS));
  const chipRadius = size * STACK_CHIP_RADIUS_RATIO;
  const shadowOffset = size * STACK_SHADOW_OFFSET_RATIO;
  if (count <= 1) {
    return { chipRadius, shadowOffset, layerStep: 0, baseOffsetY: 0, topOffsetY: 0 };
  }
  const layerStep = Math.min(size * IDEAL_LAYER_STEP_RATIO, (size * MAX_STACK_SPAN_RATIO) / (count - 1));
  const totalSpan = layerStep * (count - 1);
  // Vertically center the tower inside the hex, balancing the downward 3D lip shadow.
  const baseOffsetY = totalSpan / 2 - size * 0.015;
  const topOffsetY = baseOffsetY - totalSpan;
  return { chipRadius, shadowOffset, layerStep, baseOffsetY, topOffsetY };
};

interface HexCellProps {
  readonly coord: BoardCoord;
  readonly visual: CellVisual;
  readonly center: Point;
  readonly size: number;
  readonly theme: BoardTheme;
  readonly onPress: (coord: BoardCoord) => void;
}

const toPoints = (corners: readonly Point[]): string => corners.map(c => `${c.x},${c.y}`).join(' ');

/** Presentational component: draws one cell (empty, fill or 3D-layered stack) and reports a press. */
const HexCellView = ({ coord, visual, center, size, theme, onPress }: HexCellProps) => {
  const key = coordKey(coord);
  const emphasis = visual.emphasis && visual.emphasis !== 'none' ? visual.emphasis : undefined;
  const isPreview = emphasis === 'preview';
  const isInvalid = emphasis === 'invalid';
  const fill = visual.kind === 'fill' ? resolveColor(theme, visual.color) : theme.emptyFill;
  const layers = visual.kind === 'stack' ? visual.layers.slice(-MAX_VISIBLE_LAYERS) : [];
  const stackMetrics = computeStackMetrics(layers.length, size);
  const stackBaseY = center.y + stackMetrics.baseOffsetY;
  const label = visual.kind === 'empty' ? undefined : visual.label;
  const outerPoints = toPoints(hexCorners(center, size * 0.95));
  const topLayerY = layers.length > 0 ? center.y + stackMetrics.topOffsetY : center.y;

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
        const layerY = stackBaseY - i * stackMetrics.layerStep;
        const layerCenter = { x: center.x, y: layerY };
        const shadowCenter = { x: center.x, y: layerY + stackMetrics.shadowOffset };
        return (
          <G key={i}>
            <Polygon
              points={toPoints(hexCorners(shadowCenter, stackMetrics.chipRadius))}
              fill="rgba(15, 23, 42, 0.28)"
              fillOpacity={isPreview ? 0.45 : 1}
            />
            <Polygon
              testID={`hex-layer-${key}-${i}`}
              points={toPoints(hexCorners(layerCenter, stackMetrics.chipRadius))}
              fill={resolveColor(theme, token)}
              fillOpacity={isPreview ? 0.8 : 1}
              stroke={isPreview ? theme.emphasis.preview : 'rgba(255, 255, 255, 0.72)'}
              strokeWidth={size * 0.036}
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
          <Circle cx={center.x} cy={topLayerY} r={size * 0.3} fill="rgba(15, 23, 42, 0.76)" />
          <SvgText
            testID={`hex-label-${key}`}
            x={center.x}
            y={topLayerY + size * 0.13}
            fontSize={size * 0.38}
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
