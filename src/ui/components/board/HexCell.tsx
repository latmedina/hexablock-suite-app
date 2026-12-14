import { memo } from 'react';
import { Circle, Ellipse, G, Polygon, Text as SvgText } from 'react-native-svg';
import type { CellVisual } from '../../../adapters/presenters/CellVisual';
import type { HexCoord } from '../../../domain/geometry/HexCoord';
import { toKey } from '../../../domain/geometry/HexCoord';
import { type BoardTheme, resolveColor } from './boardTheme';
import { hexCorners, type Point } from './hexLayout';
import { layoutStack, MAX_VISIBLE_TILES, shade } from './stackLayout';

/** The renderer draws only the top layers of a high stack, so the stack stays inside its cell. */
export const MAX_VISIBLE_LAYERS = MAX_VISIBLE_TILES;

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
  const isPreview = emphasis === 'preview';
  const isInvalid = emphasis === 'invalid';
  const fill = visual.kind === 'fill' ? resolveColor(theme, visual.color) : theme.emptyFill;
  const stack = visual.kind === 'stack' ? visual.layers : [];
  const tower = stack.length > 0 ? layoutStack(center, size, stack.length) : undefined;
  const label = visual.kind === 'empty' ? undefined : visual.label;
  const outerPoints = toPoints(hexCorners(center, size * 0.95));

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
      {tower !== undefined && (
        <Ellipse cx={tower.shadow.center.x} cy={tower.shadow.center.y} rx={tower.shadow.rx} ry={tower.shadow.ry} fill="#000000" opacity={0.22} />
      )}
      {tower?.tiles.map((tile, i) => {
        const colour = resolveColor(theme, stack[tile.index] ?? '');
        const isTop = i === tower.tiles.length - 1;
        return (
          <G key={tile.index} opacity={isPreview ? 0.8 : 1}>
            <Polygon testID={`hex-side-${key}-${i}`} points={toPoints(tile.side)} fill={shade(colour, 0.62)} stroke={theme.stroke} strokeWidth={size * 0.02} />
            <Polygon testID={`hex-layer-${key}-${i}`} points={toPoints(tile.face)} fill={colour} stroke={isPreview ? theme.emphasis.preview : isTop ? '#ffffffaa' : theme.stroke} strokeWidth={size * (isTop ? 0.035 : 0.025)} />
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
      {label !== undefined && tower !== undefined && (
        <G testID={`hex-badge-${key}`}>
          <Circle cx={tower.badge.x} cy={tower.badge.y} r={tower.badgeRadius} fill="#ffffff" stroke={resolveColor(theme, stack[stack.length - 1] ?? '')} strokeWidth={size * 0.07} />
          <SvgText testID={`hex-label-${key}`} x={tower.badge.x} y={tower.badge.y + tower.badgeRadius * 0.42} fontSize={tower.badgeRadius * 1.2} fontWeight="bold" fill={theme.label} textAnchor="middle">
            {label}
          </SvgText>
        </G>
      )}
      {label !== undefined && tower === undefined && (
        <SvgText testID={`hex-label-${key}`} x={center.x} y={center.y + size * 0.18} fontSize={size * 0.5} fontWeight="bold" fill={theme.label} textAnchor="middle">
          {label}
        </SvgText>
      )}
    </G>
  );
};

export const HexCell = memo(HexCellView);
