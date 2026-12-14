import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { coordKey } from '../../../adapters/presenters/CellVisual';
import type { BoardPlaybackStep, BoardTransition } from '../../../adapters/viewmodels/BoardTransition';
import { type BoardTheme, defaultBoardTheme, resolveColor } from './boardTheme';
import { computeStackMetrics, MAX_VISIBLE_LAYERS, STACK_CHIP_RADIUS_RATIO } from './HexCell';
import { type Bounds, type ContainerSize, hexCorners, hexToScreenPoint } from './hexLayout';

export interface BoardAnimationOverlayProps {
  readonly transition: BoardTransition | null | undefined;
  /** Active step-by-step playback choreography (e.g. Hexa Sort placement/flip-transfer/pop-clear). */
  readonly activeStep?: BoardPlaybackStep | null;
  /** Synchronized 0..1 progress value driving the current `activeStep`. */
  readonly stepProgress?: Animated.Value | null;
  readonly container: ContainerSize;
  readonly bounds: Bounds;
  readonly cellSize: number;
  readonly t: (key: string) => string;
  readonly theme?: BoardTheme;
}

const SPARK_ANGLES: ReadonlyArray<readonly [number, number]> = [
  [0.9, -0.85],
  [-0.9, -0.85],
  [1.0, 0.65],
  [-1.0, 0.65],
  [0, -1.15],
  [0, 1.0],
];

const formatBannerText = (transition: BoardTransition, t: (key: string) => string): string | null => {
  const parts: string[] = [];
  if (transition.bannerKey !== undefined) {
    const label = t(transition.bannerKey);
    parts.push(transition.bannerValue !== undefined ? `${label} ×${transition.bannerValue}` : label);
  }
  if (transition.points > 0) {
    parts.push(`+${transition.points}`);
  }
  return parts.length > 0 ? parts.join('  ·  ') : null;
};

/** Real pointy-top 3D hexagonal tile used for flying unstacking chips, pop-offs and line clears. */
const HexTileSvg = ({
  radius,
  fill,
  stroke = 'rgba(255, 255, 255, 0.85)',
}: {
  readonly radius: number;
  readonly fill: string;
  readonly stroke?: string;
}) => {
  const pad = 4;
  const w = Math.ceil(radius * Math.sqrt(3) + pad * 2);
  const h = Math.ceil(radius * 2 + radius * 0.25 + pad * 2);
  const cx = w / 2;
  const cy = radius + pad;
  const topPts = hexCorners({ x: cx, y: cy }, radius)
    .map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
  const lipPts = hexCorners({ x: cx, y: cy + radius * 0.18 }, radius)
    .map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');

  return (
    <Svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <Polygon points={lipPts} fill="rgba(15, 23, 42, 0.34)" />
      <Polygon points={topPts} fill={fill} stroke={stroke} strokeWidth={Math.max(1.5, radius * 0.1)} />
    </Svg>
  );
};

/**
 * Pure React Native Animated effects layer drawn over BoardRenderer (pointerEvents="none"):
 * - Step-by-step Hexa Sort choreography: drop-in settle, tile-by-tile 3D flipping SVG hex
 *   transfers, and top-down 10-stack pop fountain with golden halo & sparkles.
 * - Instant board transitions: Hexa Lines SVG hex line-clear bursts + sparks, Hexa Merge
 *   merge rings, placement ripples, and floating celebration banners.
 */
export const BoardAnimationOverlay = ({
  transition,
  activeStep = null,
  stepProgress = null,
  container,
  bounds,
  cellSize,
  t,
  theme = defaultBoardTheme,
}: BoardAnimationOverlayProps) => {
  const [active, setActive] = useState<BoardTransition | null>(null);
  const progress = useRef(new Animated.Value(0)).current;
  const bannerProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (transition == null) {
      setActive(null);
      return;
    }

    let alive = true;
    setActive(transition);
    progress.setValue(0);
    bannerProgress.setValue(0);

    const hasPlayback = (transition.playback?.length ?? 0) > 0;
    const hasHeavyFx =
      transition.transfers.length > 0 ||
      transition.bursts.some(burst => burst.kind === 'cleared' || burst.kind === 'merged');
    const fxDuration = hasHeavyFx ? 460 : 260;
    const bannerDuration = hasPlayback
      ? 1100
      : transition.bannerKey !== undefined
        ? 780
        : 540;

    const anim = Animated.parallel([
      Animated.timing(progress, {
        toValue: 1,
        duration: fxDuration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(bannerProgress, {
        toValue: 1,
        duration: bannerDuration,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]);

    anim.start(({ finished }) => {
      if (alive && finished) setActive(null);
    });

    return () => {
      alive = false;
      anim.stop();
    };
  }, [transition, progress, bannerProgress]);

  if (container.width <= 0 || container.height <= 0) {
    return null;
  }

  const hasStepPlayback = activeStep !== null && stepProgress !== null;
  if (!hasStepPlayback && active === null) {
    return null;
  }

  const bannerText = active !== null ? formatBannerText(active, t) : null;
  const isSpecialBanner = active?.bannerKey !== undefined;
  const showInstantFx =
    active !== null && !hasStepPlayback && (active.playback?.length ?? 0) === 0;

  const renderPlaybackStep = () => {
    if (activeStep === null || stepProgress === null) return null;
    const { action } = activeStep;

    if (action.kind === 'place') {
      const pt = hexToScreenPoint(action.at, container, bounds, cellSize);
      if (pt === null) return null;
      const fill = resolveColor(theme, action.color);
      const tileRadius = Math.max(10, pt.radiusPx * STACK_CHIP_RADIUS_RATIO);
      const tileW = Math.ceil(tileRadius * Math.sqrt(3) + 8);
      const tileH = Math.ceil(tileRadius * 2.25 + 8);
      const diameter = Math.max(22, pt.radiusPx * 1.85);

      return (
        <View style={styles.layer} pointerEvents="none" testID="playback-place-fx">
          <Animated.View
            style={[
              styles.ring,
              {
                left: pt.x - diameter / 2,
                top: pt.y - diameter / 2,
                width: diameter,
                height: diameter,
                borderRadius: diameter / 2,
                borderColor: fill,
                opacity: stepProgress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.85, 0.55, 0] }),
                transform: [{ scale: stepProgress.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1.35] }) }],
              },
            ]}
          />
          <Animated.View
            style={{
              position: 'absolute',
              left: pt.x - tileW / 2,
              top: pt.y - tileH / 2,
              opacity: stepProgress.interpolate({ inputRange: [0, 0.75, 1], outputRange: [0.95, 0.8, 0] }),
              transform: [
                { translateY: stepProgress.interpolate({ inputRange: [0, 0.7, 1], outputRange: [-pt.radiusPx * 0.65, 2, 0] }) },
                { scale: stepProgress.interpolate({ inputRange: [0, 0.65, 1], outputRange: [1.22, 0.96, 1] }) },
              ],
            }}
          >
            <HexTileSvg radius={tileRadius} fill={fill} />
          </Animated.View>
        </View>
      );
    }

    if (action.kind === 'transfer') {
      const fromPt = hexToScreenPoint(action.from, container, bounds, cellSize);
      const toPt = hexToScreenPoint(action.to, container, bounds, cellSize);
      if (fromPt === null || toPt === null) return null;

      const fill = resolveColor(theme, action.color);
      const srcMetrics = computeStackMetrics(action.fromHeightBefore, fromPt.radiusPx);
      const dstMetrics = computeStackMetrics(action.toHeightBefore + action.count, toPt.radiusPx);
      const tileRadius = Math.max(10, srcMetrics.chipRadius);
      const tileW = Math.ceil(tileRadius * Math.sqrt(3) + 8);
      const tileH = Math.ceil(tileRadius * 2.25 + 8);

      const visibleCount = Math.min(action.count, 8);
      const staggerSpan = visibleCount > 1 ? 0.44 / (visibleCount - 1) : 0;
      const flightLen = 0.52;
      const tiltDeg = toPt.x >= fromPt.x ? '18deg' : '-18deg';
      const arcLift = Math.max(30, fromPt.radiusPx * 1.35);
      const destRingDiameter = Math.max(24, toPt.radiusPx * 1.85);

      return (
        <View style={styles.layer} pointerEvents="none" testID="playback-transfer-fx">
          <Animated.View
            style={[
              styles.ring,
              {
                left: toPt.x - destRingDiameter / 2,
                top: toPt.y - destRingDiameter / 2,
                width: destRingDiameter,
                height: destRingDiameter,
                borderRadius: destRingDiameter / 2,
                borderColor: fill,
                opacity: stepProgress.interpolate({
                  inputRange: [0, 0.35, 0.75, 1],
                  outputRange: [0, 0.55, 0.85, 0],
                }),
                transform: [
                  {
                    scale: stepProgress.interpolate({
                      inputRange: [0, 0.4, 0.8, 1],
                      outputRange: [0.8, 1.05, 1.32, 1.48],
                    }),
                  },
                ],
              },
            ]}
          />
          {Array.from({ length: visibleCount }, (_, i) => {
            const start = 0.01 + i * staggerSpan;
            const end = Math.min(0.99, start + flightLen);
            const mid = (start + end) / 2;
            const fadeIn = Math.min(mid - 0.01, start + 0.05);
            const fadeOut = Math.max(mid + 0.01, end - 0.04);

            const srcVisible = Math.min(MAX_VISIBLE_LAYERS, action.fromHeightBefore);
            const dstVisible = Math.min(MAX_VISIBLE_LAYERS, action.toHeightBefore + action.count);
            const srcLayerIdx = Math.max(0, srcVisible - 1 - i);
            const dstLayerIdx = Math.max(0, Math.min(dstVisible - 1, Math.min(MAX_VISIBLE_LAYERS - 1, action.toHeightBefore + i)));
            const startX = fromPt.x;
            const startY = fromPt.y + srcMetrics.baseOffsetY - srcLayerIdx * srcMetrics.layerStep;
            const targetX = toPt.x;
            const targetY = toPt.y + dstMetrics.baseOffsetY - dstLayerIdx * dstMetrics.layerStep;
            const dx = targetX - startX;
            const dy = targetY - startY;

            const tx = stepProgress.interpolate({
              inputRange: [0, start, end, 1],
              outputRange: [0, 0, dx, dx],
              extrapolate: 'clamp',
            });
            const ty = stepProgress.interpolate({
              inputRange: [0, start, mid, end, 1],
              outputRange: [0, 0, dy * 0.5 - arcLift, dy, dy],
              extrapolate: 'clamp',
            });
            const flipScaleY = stepProgress.interpolate({
              inputRange: [0, start, mid, end, 1],
              outputRange: [1, 1, 0.16, 1, 1],
              extrapolate: 'clamp',
            });
            const scaleX = stepProgress.interpolate({
              inputRange: [0, start, mid, end, 1],
              outputRange: [0.95, 1, 1.16, 1.02, 0.95],
              extrapolate: 'clamp',
            });
            const rotate = stepProgress.interpolate({
              inputRange: [0, start, mid, end, 1],
              outputRange: ['0deg', '0deg', tiltDeg, '0deg', '0deg'],
              extrapolate: 'clamp',
            });
            const opacity = stepProgress.interpolate({
              inputRange: [0, start, fadeIn, fadeOut, end, 1],
              outputRange: [0, 0, 1, 1, 0, 0],
              extrapolate: 'clamp',
            });

            return (
              <Animated.View
                key={`flip-${i}`}
                testID={`flying-hex-${i}`}
                style={{
                  position: 'absolute',
                  left: startX - tileW / 2,
                  top: startY - tileH / 2,
                  opacity,
                  transform: [
                    { translateX: tx },
                    { translateY: ty },
                    { rotate },
                    { scaleX },
                    { scaleY: flipScaleY },
                  ],
                }}
              >
                <HexTileSvg radius={tileRadius} fill={fill} />
              </Animated.View>
            );
          })}
        </View>
      );
    }

    // action.kind === 'clear': golden halo on the full 10-stack, then top-down pop fountain + sparkles!
    const pt = hexToScreenPoint(action.at, container, bounds, cellSize);
    if (pt === null) return null;
    const fill = resolveColor(theme, action.color);
    const clearMetrics = computeStackMetrics(action.heightBefore, pt.radiusPx);
    const tileRadius = Math.max(10, clearMetrics.chipRadius);
    const tileW = Math.ceil(tileRadius * Math.sqrt(3) + 8);
    const tileH = Math.ceil(tileRadius * 2.25 + 8);
    const haloDiameter = Math.max(28, pt.radiusPx * 2.1);
    const visibleCount = Math.min(action.count, MAX_VISIBLE_LAYERS);
    const popStartBase = 0.14;
    const popSpan = visibleCount > 1 ? 0.5 / (visibleCount - 1) : 0;

    return (
      <View style={styles.layer} pointerEvents="none" testID="playback-clear-fx">
        <Animated.View
          style={[
            styles.clearHalo,
            {
              left: pt.x - haloDiameter / 2,
              top: pt.y - haloDiameter / 2,
              width: haloDiameter,
              height: haloDiameter,
              borderRadius: haloDiameter / 2,
              borderColor: '#f59e0b',
              backgroundColor: fill,
              opacity: stepProgress.interpolate({
                inputRange: [0, 0.2, 0.65, 1],
                outputRange: [0.15, 0.55, 0.3, 0],
              }),
              transform: [
                {
                  scale: stepProgress.interpolate({
                    inputRange: [0, 0.22, 1],
                    outputRange: [0.85, 1.32, 1.85],
                  }),
                },
              ],
            },
          ]}
        />

        {SPARK_ANGLES.map(([dx, dy], sparkIdx) => {
          const travel = pt.radiusPx * 1.9;
          return (
            <Animated.View
              key={`clear-spark-${sparkIdx}`}
              style={[
                styles.sparkLarge,
                {
                  left: pt.x - 5,
                  top: pt.y - 5,
                  backgroundColor: sparkIdx % 2 === 0 ? fill : '#fbbf24',
                  opacity: stepProgress.interpolate({
                    inputRange: [0, 0.15, 0.72, 1],
                    outputRange: [0, 1, 0.85, 0],
                  }),
                  transform: [
                    { translateX: stepProgress.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0, dx * travel] }) },
                    { translateY: stepProgress.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0, dy * travel] }) },
                    { scale: stepProgress.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0.4, 1.3, 0.2] }) },
                  ],
                },
              ]}
            />
          );
        })}

        {Array.from({ length: visibleCount }, (_, i) => {
          const start = popStartBase + i * popSpan;
          const mid = Math.min(0.95, start + 0.16);
          const end = Math.min(0.99, start + 0.34);
          const fadeIn = Math.min(mid - 0.01, start + 0.03);
          const visibleHeight = Math.min(MAX_VISIBLE_LAYERS, action.heightBefore);
          const layerIdx = Math.max(0, visibleHeight - 1 - i);
          const originY = pt.y + clearMetrics.baseOffsetY - layerIdx * clearMetrics.layerStep;
          const fanX = (i % 2 === 0 ? 1 : -1) * ((i % 3) + 1) * pt.radiusPx * 0.26;
          const popY = -pt.radiusPx * (1.55 + (i % 3) * 0.28);

          return (
            <Animated.View
              key={`pop-${i}`}
              testID={`popping-hex-${i}`}
              style={{
                position: 'absolute',
                left: pt.x - tileW / 2,
                top: originY - tileH / 2,
                opacity: stepProgress.interpolate({
                  inputRange: [0, start, fadeIn, mid, end, 1],
                  outputRange: [0, 0, 1, 0.95, 0, 0],
                  extrapolate: 'clamp',
                }),
                transform: [
                  {
                    translateX: stepProgress.interpolate({
                      inputRange: [0, start, end, 1],
                      outputRange: [0, 0, fanX, fanX],
                      extrapolate: 'clamp',
                    }),
                  },
                  {
                    translateY: stepProgress.interpolate({
                      inputRange: [0, start, mid, end, 1],
                      outputRange: [0, 0, popY * 0.72, popY, popY],
                      extrapolate: 'clamp',
                    }),
                  },
                  {
                    scaleX: stepProgress.interpolate({
                      inputRange: [0, start, mid, end, 1],
                      outputRange: [1, 1, 1.24, 0.25, 0.2],
                      extrapolate: 'clamp',
                    }),
                  },
                  {
                    scaleY: stepProgress.interpolate({
                      inputRange: [0, start, mid, end, 1],
                      outputRange: [1, 1, 0.28, 0.9, 0.2],
                      extrapolate: 'clamp',
                    }),
                  },
                ],
              }}
            >
              <HexTileSvg radius={tileRadius} fill={fill} stroke="#fef08a" />
            </Animated.View>
          );
        })}
      </View>
    );
  };

  return (
    <View style={styles.layer} pointerEvents="none" testID="board-animation-overlay">
      {hasStepPlayback && renderPlaybackStep()}

      {showInstantFx &&
        active.bursts.map((burst, index) => {
          const pt = hexToScreenPoint(burst.coord, container, bounds, cellSize);
          if (pt === null) return null;
          const fill = resolveColor(theme, burst.color);
          const diameter = Math.max(18, pt.radiusPx * 1.75);
          const key = `${active.id}-burst-${coordKey(burst.coord)}-${index}`;

          if (burst.kind === 'cleared') {
            const tileRadius = Math.max(11, pt.radiusPx * 0.9);
            const tileW = Math.ceil(tileRadius * Math.sqrt(3) + 8);
            const tileH = Math.ceil(tileRadius * 2.25 + 8);
            const scale = progress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1.32, 0.25] });
            const opacity = progress.interpolate({ inputRange: [0, 0.28, 1], outputRange: [0.96, 0.82, 0] });
            const sparkOpacity = progress.interpolate({ inputRange: [0, 0.55, 1], outputRange: [1, 0.85, 0] });
            const sparkScale = progress.interpolate({ inputRange: [0, 1], outputRange: [1.15, 0.25] });

            return (
              <View key={key} style={[styles.anchor, { left: pt.x, top: pt.y }]}>
                <Animated.View
                  style={{
                    position: 'absolute',
                    left: -tileW / 2,
                    top: -tileH / 2,
                    opacity,
                    transform: [{ scale }],
                  }}
                >
                  <HexTileSvg radius={tileRadius} fill={fill} stroke="#ffffff" />
                </Animated.View>
                {SPARK_ANGLES.slice(0, 4).map(([dx, dy], sparkIdx) => {
                  const travel = pt.radiusPx * 1.45;
                  const tx = progress.interpolate({ inputRange: [0, 1], outputRange: [0, dx * travel] });
                  const ty = progress.interpolate({ inputRange: [0, 1], outputRange: [0, dy * travel] });
                  return (
                    <Animated.View
                      key={sparkIdx}
                      style={[
                        styles.spark,
                        {
                          backgroundColor: fill,
                          opacity: sparkOpacity,
                          transform: [{ translateX: tx }, { translateY: ty }, { scale: sparkScale }],
                        },
                      ]}
                    />
                  );
                })}
              </View>
            );
          }

          if (burst.kind === 'merged') {
            const scale = progress.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0.75, 1.32, 1.55] });
            const opacity = progress.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.95, 0.78, 0] });
            return (
              <Animated.View
                key={key}
                style={[
                  styles.ring,
                  {
                    left: pt.x - diameter / 2,
                    top: pt.y - diameter / 2,
                    width: diameter,
                    height: diameter,
                    borderRadius: diameter / 2,
                    borderColor: fill,
                    opacity,
                    transform: [{ scale }],
                  },
                ]}
              />
            );
          }

          const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.24] });
          const opacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0.48, 0] });
          return (
            <Animated.View
              key={key}
              style={[
                styles.ringThin,
                {
                  left: pt.x - diameter / 2,
                  top: pt.y - diameter / 2,
                  width: diameter,
                  height: diameter,
                  borderRadius: diameter / 2,
                  borderColor: fill,
                  opacity,
                  transform: [{ scale }],
                },
              ]}
            />
          );
        })}

      {bannerText !== null && (
        <Animated.View
          testID="fx-banner"
          style={[
            styles.banner,
            isSpecialBanner && styles.bannerSpecial,
            {
              opacity: bannerProgress.interpolate({
                inputRange: [0, 0.14, 0.78, 1],
                outputRange: [0, 1, 1, 0],
              }),
              transform: [
                {
                  translateY: bannerProgress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [14, -18],
                  }),
                },
                {
                  scale: bannerProgress.interpolate({
                    inputRange: [0, 0.18, 1],
                    outputRange: [0.85, 1.06, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <Text style={[styles.bannerText, isSpecialBanner && styles.bannerSpecialText]}>{bannerText}</Text>
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'visible',
  },
  anchor: {
    position: 'absolute',
    width: 0,
    height: 0,
  },
  clearHalo: {
    position: 'absolute',
    borderWidth: 3.5,
  },
  spark: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    marginLeft: -4,
    marginTop: -4,
    borderWidth: 1,
    borderColor: '#ffffff',
  },
  sparkLarge: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  ring: {
    position: 'absolute',
    borderWidth: 4,
    backgroundColor: 'transparent',
  },
  ringThin: {
    position: 'absolute',
    borderWidth: 2.5,
    backgroundColor: 'transparent',
  },
  banner: {
    position: 'absolute',
    top: 10,
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  bannerSpecial: {
    backgroundColor: '#1e88e5',
  },
  bannerText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  bannerSpecialText: {
    fontSize: 15,
  },
});
