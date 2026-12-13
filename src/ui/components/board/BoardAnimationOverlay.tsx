import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import type { BoardTransition } from '../../../adapters/viewmodels/BoardTransition';
import { toKey } from '../../../domain/geometry/HexCoord';
import { type BoardTheme, defaultBoardTheme, resolveColor } from './boardTheme';
import { type Bounds, type ContainerSize, hexToScreenPoint } from './hexLayout';

export interface BoardAnimationOverlayProps {
  readonly transition: BoardTransition | null | undefined;
  readonly container: ContainerSize;
  readonly bounds: Bounds;
  readonly cellSize: number;
  readonly t: (key: string) => string;
  readonly theme?: BoardTheme;
}

const SPARK_ANGLES: ReadonlyArray<readonly [number, number]> = [
  [0.85, -0.85],
  [-0.85, -0.85],
  [0.95, 0.75],
  [-0.95, 0.75],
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

/**
 * Pure React Native Animated effects layer drawn over BoardRenderer (pointerEvents="none"):
 * line-clear bursts + sparks, Hexa Sort unstacking flying chips, merge pulse rings,
 * placement confirmation ripples, and floating score/event celebration banners.
 */
export const BoardAnimationOverlay = ({
  transition,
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

    const hasHeavyFx =
      transition.transfers.length > 0 ||
      transition.bursts.some(burst => burst.kind === 'cleared' || burst.kind === 'merged');
    const fxDuration = hasHeavyFx ? 440 : 260;

    const anim = Animated.parallel([
      Animated.timing(progress, {
        toValue: 1,
        duration: fxDuration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(bannerProgress, {
        toValue: 1,
        duration: transition.bannerKey !== undefined ? 760 : 540,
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

  if (active === null || container.width <= 0 || container.height <= 0) {
    return null;
  }

  const bannerText = formatBannerText(active, t);
  const isSpecialBanner = active.bannerKey !== undefined;

  return (
    <View style={styles.layer} pointerEvents="none" testID="board-animation-overlay">
      {active.bursts.map((burst, index) => {
        const pt = hexToScreenPoint(burst.coord, container, bounds, cellSize);
        if (pt === null) return null;
        const fill = resolveColor(theme, burst.color);
        const diameter = Math.max(18, pt.radiusPx * 1.75);
        const key = `${active.id}-burst-${toKey(burst.coord)}-${index}`;

        if (burst.kind === 'cleared') {
          const scale = progress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.95, 1.38, 1.8] });
          const opacity = progress.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0.92, 0.72, 0] });
          const sparkOpacity = progress.interpolate({ inputRange: [0, 0.55, 1], outputRange: [1, 0.85, 0] });
          const sparkScale = progress.interpolate({ inputRange: [0, 1], outputRange: [1.1, 0.25] });

          return (
            <View key={key} style={[styles.anchor, { left: pt.x, top: pt.y }]}>
              <Animated.View
                style={[
                  styles.burstDisc,
                  {
                    width: diameter,
                    height: diameter,
                    borderRadius: diameter / 2,
                    marginLeft: -diameter / 2,
                    marginTop: -diameter / 2,
                    backgroundColor: fill,
                    borderColor: '#ffffff',
                    opacity,
                    transform: [{ scale }],
                  },
                ]}
              />
              {SPARK_ANGLES.map(([dx, dy], sparkIdx) => {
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

        if (burst.kind === 'unstacked') {
          const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [1.05, 0.55] });
          const opacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0.65, 0] });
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

      {active.transfers.flatMap((transfer, transferIdx) => {
        const fromPt = hexToScreenPoint(transfer.from, container, bounds, cellSize);
        const toPt = hexToScreenPoint(transfer.to, container, bounds, cellSize);
        if (fromPt === null || toPt === null) return [];

        const fill = resolveColor(theme, transfer.color);
        const chipSize = Math.max(14, fromPt.radiusPx * 0.9);
        const dx = toPt.x - fromPt.x;
        const dy = toPt.y - fromPt.y;
        const arcLift = Math.max(18, fromPt.radiusPx * 0.85);

        return Array.from({ length: transfer.count }, (_, chipIdx) => {
          const start = 0.01 + chipIdx * 0.13;
          const fadeIn = start + 0.07;
          const end = Math.min(0.98, start + 0.68);
          const mid = (start + end) / 2;
          const translateX = progress.interpolate({
            inputRange: [0, start, end, 1],
            outputRange: [0, 0, dx, dx],
            extrapolate: 'clamp',
          });
          const translateY = progress.interpolate({
            inputRange: [0, start, mid, end, 1],
            outputRange: [0, 0, dy * 0.5 - arcLift, dy, dy],
            extrapolate: 'clamp',
          });
          const scale = progress.interpolate({
            inputRange: [0, start, mid, end, 1],
            outputRange: [0.75, 0.9, 1.18, 0.92, 0.75],
            extrapolate: 'clamp',
          });
          const opacity = progress.interpolate({
            inputRange: [0, start, fadeIn, end, 1],
            outputRange: [0, 0, 1, 0.92, 0],
            extrapolate: 'clamp',
          });

          return (
            <Animated.View
              key={`${active.id}-chip-${transferIdx}-${chipIdx}`}
              testID={`flying-chip-${transferIdx}-${chipIdx}`}
              style={[
                styles.flyingChip,
                {
                  left: fromPt.x - chipSize / 2,
                  top: fromPt.y - chipSize / 2 - chipIdx * 4,
                  width: chipSize,
                  height: chipSize * 0.72,
                  borderRadius: chipSize * 0.34,
                  backgroundColor: fill,
                  opacity,
                  transform: [{ translateX }, { translateY }, { scale }],
                },
              ]}
            />
          );
        });
      })}

      {bannerText !== null && (
        <Animated.View
          testID="fx-banner"
          style={[
            styles.banner,
            isSpecialBanner && styles.bannerSpecial,
            {
              opacity: bannerProgress.interpolate({
                inputRange: [0, 0.16, 0.76, 1],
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
                    inputRange: [0, 0.2, 1],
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
  burstDisc: {
    position: 'absolute',
    borderWidth: 2.5,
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
  flyingChip: {
    position: 'absolute',
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  banner: {
    position: 'absolute',
    top: 10,
    alignSelf: 'center',
    backgroundColor: 'rgba(31, 41, 51, 0.9)',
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
