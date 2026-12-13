import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ControlsView, MiniBoardView, PlayerIntent } from '../../../adapters/input/InputAdapter';
import type { GameScreenView } from '../../../adapters/viewmodels/GameSessionViewModel';
import type { HexCoord, HexDirection } from '../../../domain/geometry/HexCoord';
import {
  BoardAnimationOverlay,
  BoardRenderer,
  boardBounds,
  screenPointToHex,
  swipeToHexDirection,
} from '../../components/board';
import { DirectionPad, MiniBoard, OfferControls, TrayControls } from '../../components/controls';

export type TranslateFn = (key: string) => string;

export interface GameScreenProps {
  readonly view: GameScreenView;
  /** i18n translator: every visible text is a key (ES/EN), never a literal. */
  readonly t: TranslateFn;
  readonly onIntent: (intent: PlayerIntent) => void;
  /** Live drag placement preview callback (`coord === null` clears preview). */
  readonly onPreview?: (index: number | null, coord: HexCoord | null) => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly onRestart: () => void;
  /** Present only when the level has a next one (level games). */
  readonly onNextLevel?: () => void;
  readonly onExit?: () => void;
}

interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface DragState {
  readonly index: number | null;
  readonly item: MiniBoardView;
  readonly x: number;
  readonly y: number;
}

const BOARD_CELL_SIZE = 32;
const DRAG_LIFT_Y = 56;
const GHOST_PIECE_SIZE = 84;
const BOARD_DRAG_THRESHOLD_PX = 8;
const SWIPE_THRESHOLD_PX = 24;

const DIRECTION_ARROWS: Readonly<Record<HexDirection, string>> = {
  E: '→',
  NE: '↗',
  NW: '↖',
  W: '←',
  SW: '↙',
  SE: '↘',
};

const Button = ({
  id,
  text,
  onPress,
  disabled = false,
  variant = 'dark',
}: {
  id: string;
  text: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'dark' | 'primary' | 'outline';
}) => (
  <Pressable
    testID={id}
    accessibilityRole="button"
    disabled={disabled}
    onPress={onPress}
    style={[
      styles.button,
      variant === 'primary' && styles.buttonPrimary,
      variant === 'outline' && styles.buttonOutline,
      disabled && styles.disabled,
    ]}
  >
    <Text style={[styles.buttonText, variant === 'outline' && styles.buttonOutlineText]}>{text}</Text>
  </Pressable>
);

const Controls = ({
  controls,
  t,
  onIntent,
  draggingIndex,
  draggingOffer,
  onTrayDragStart,
  onTrayDragMove,
  onTrayDragEnd,
  onOfferDragStart,
  onOfferDragMove,
  onOfferDragEnd,
  onDragCancel,
}: {
  controls: ControlsView;
  t: TranslateFn;
  onIntent: (intent: PlayerIntent) => void;
  draggingIndex: number | null;
  draggingOffer: boolean;
  onTrayDragStart: (index: number, x: number, y: number) => void;
  onTrayDragMove: (index: number, x: number, y: number) => void;
  onTrayDragEnd: (index: number, x: number, y: number) => void;
  onOfferDragStart: (x: number, y: number) => void;
  onOfferDragMove: (x: number, y: number) => void;
  onOfferDragEnd: (x: number, y: number) => void;
  onDragCancel: () => void;
}) => {
  if (controls.kind === 'tray') {
    return (
      <TrayControls
        items={controls.items}
        selected={controls.selected}
        onSelect={index => onIntent({ type: 'selectItem', index })}
        label={index => `${t('game.piece')} ${index + 1}`}
        draggingIndex={draggingIndex}
        onDragStart={onTrayDragStart}
        onDragMove={onTrayDragMove}
        onDragEnd={onTrayDragEnd}
        onDragCancel={onDragCancel}
        {...(controls.rotatable === true && { rotate: { text: t('game.rotate'), onRotate: () => onIntent({ type: 'rotate' }) } })}
      />
    );
  }
  if (controls.kind === 'offer') {
    return (
      <OfferControls
        item={controls.item}
        caption={t('game.nextStack')}
        dragging={draggingOffer}
        onDragStart={onOfferDragStart}
        onDragMove={onOfferDragMove}
        onDragEnd={onOfferDragEnd}
        onDragCancel={onDragCancel}
      />
    );
  }
  return (
    <DirectionPad
      directions={controls.directions}
      onDirection={direction => onIntent({ type: 'direction', direction })}
      label={direction => t(`direction.${direction}`)}
    />
  );
};

/**
 * The one game screen for every variant (UI-04). Draws a GameScreenView with full touch gestures
 * (borderless drag-and-drop with live green/red hex previews on the board for tray & offer games,
 * 6-direction swipe on the board for slide games) and animated feedback for clears, unstacking
 * and merges. Never asks which game runs.
 */
export const GameScreen = ({ view, t, onIntent, onPreview, onUndo, onRedo, onRestart, onNextLevel, onExit }: GameScreenProps) => {
  const [targetSeen, setTargetSeen] = useState(false);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [swipeHint, setSwipeHint] = useState<HexDirection | null>(null);
  const [boardSize, setBoardSize] = useState<{ readonly width: number; readonly height: number }>({ width: 0, height: 0 });

  const screenRef = useRef<ComponentRef<typeof View>>(null);
  const boardRef = useRef<ComponentRef<typeof View>>(null);
  const screenOriginRef = useRef<{ readonly x: number; readonly y: number }>({ x: 0, y: 0 });
  const boardRectRef = useRef<Rect>({ x: 0, y: 0, width: 0, height: 0 });
  const scoreScale = useRef(new Animated.Value(1)).current;
  const prevScoreRef = useRef(view.score);

  const bounds = useMemo(
    () => boardBounds(view.board.cells.map(cell => cell.coord), BOARD_CELL_SIZE),
    [view.board],
  );

  const latestRef = useRef({ view, bounds, onIntent, onPreview });
  latestRef.current = { view, bounds, onIntent, onPreview };

  useEffect(() => {
    if (!view.targetReached) setTargetSeen(false);
  }, [view.targetReached]);

  useEffect(() => {
    if (view.score > prevScoreRef.current) {
      scoreScale.setValue(1);
      const pop = Animated.sequence([
        Animated.timing(scoreScale, { toValue: 1.18, duration: 110, useNativeDriver: true }),
        Animated.timing(scoreScale, { toValue: 1, duration: 150, useNativeDriver: true }),
      ]);
      pop.start();
      prevScoreRef.current = view.score;
      return () => pop.stop();
    }
    prevScoreRef.current = view.score;
    return undefined;
  }, [view.score, scoreScale]);

  const measureRects = useCallback(() => {
    screenRef.current?.measureInWindow?.((x: number, y: number) => {
      if (Number.isFinite(x) && Number.isFinite(y)) {
        screenOriginRef.current = { x, y };
      }
    });
    boardRef.current?.measureInWindow?.((x: number, y: number, width: number, height: number) => {
      if (Number.isFinite(x) && Number.isFinite(y) && width > 0 && height > 0) {
        boardRectRef.current = { x, y, width, height };
      }
    });
  }, []);

  const coordFromWindowPoint = useCallback((pageX: number, pageY: number, liftY: number): HexCoord | null => {
    const rect = boardRectRef.current;
    if (rect.width <= 0 || rect.height <= 0) return null;
    const targetY = pageY - liftY;
    const margin = 24;
    if (
      pageX < rect.x - margin ||
      pageX > rect.x + rect.width + margin ||
      targetY < rect.y - margin ||
      targetY > rect.y + rect.height + margin
    ) {
      return null;
    }
    return screenPointToHex(
      { x: pageX - rect.x, y: targetY - rect.y },
      { width: rect.width, height: rect.height },
      latestRef.current.bounds,
      BOARD_CELL_SIZE,
    );
  }, []);

  const updateDragPreview = useCallback(
    (index: number | null, item: MiniBoardView, pageX: number, pageY: number, liftY: number) => {
      const origin = screenOriginRef.current;
      setDrag({ index, item, x: pageX - origin.x, y: pageY - origin.y - liftY });
      const coord = coordFromWindowPoint(pageX, pageY, liftY);
      latestRef.current.onPreview?.(index, coord);
    },
    [coordFromWindowPoint],
  );

  const finishDrag = useCallback(
    (index: number | null, pageX: number, pageY: number, liftY: number) => {
      const coord = coordFromWindowPoint(pageX, pageY, liftY);
      setDrag(null);
      latestRef.current.onPreview?.(null, null);
      if (coord !== null) {
        latestRef.current.onIntent({ type: 'dropItem', index, coord });
      }
    },
    [coordFromWindowPoint],
  );

  const cancelDrag = useCallback(() => {
    setDrag(null);
    setSwipeHint(null);
    latestRef.current.onPreview?.(null, null);
  }, []);

  const handleTrayDragStart = useCallback(
    (index: number, pageX: number, pageY: number) => {
      measureRects();
      const { controls } = latestRef.current.view;
      if (controls.kind !== 'tray') return;
      const item = controls.items[index];
      if (item == null) return;
      updateDragPreview(index, item, pageX, pageY, DRAG_LIFT_Y);
    },
    [measureRects, updateDragPreview],
  );

  const handleTrayDragMove = useCallback(
    (index: number, pageX: number, pageY: number) => {
      const { controls } = latestRef.current.view;
      if (controls.kind !== 'tray') return;
      const item = controls.items[index];
      if (item == null) return;
      updateDragPreview(index, item, pageX, pageY, DRAG_LIFT_Y);
    },
    [updateDragPreview],
  );

  const handleTrayDragEnd = useCallback(
    (index: number, pageX: number, pageY: number) => {
      finishDrag(index, pageX, pageY, DRAG_LIFT_Y);
    },
    [finishDrag],
  );

  const handleOfferDragStart = useCallback(
    (pageX: number, pageY: number) => {
      measureRects();
      const { controls } = latestRef.current.view;
      if (controls.kind !== 'offer') return;
      updateDragPreview(null, controls.item, pageX, pageY, DRAG_LIFT_Y);
    },
    [measureRects, updateDragPreview],
  );

  const handleOfferDragMove = useCallback(
    (pageX: number, pageY: number) => {
      const { controls } = latestRef.current.view;
      if (controls.kind !== 'offer') return;
      updateDragPreview(null, controls.item, pageX, pageY, DRAG_LIFT_Y);
    },
    [updateDragPreview],
  );

  const handleOfferDragEnd = useCallback(
    (pageX: number, pageY: number) => {
      finishDrag(null, pageX, pageY, DRAG_LIFT_Y);
    },
    [finishDrag],
  );

  /** Board PanResponder: 6-direction swipe in slide games, or live-preview slide-to-place in tray/offer games. */
  const boardPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) => {
        const { view: currentView } = latestRef.current;
        if (currentView.outcome !== 'playing') return false;
        const distance = Math.hypot(gesture.dx, gesture.dy);
        if (currentView.controls.kind === 'directions') {
          return distance >= SWIPE_THRESHOLD_PX;
        }
        if (currentView.controls.kind === 'offer') {
          return distance >= BOARD_DRAG_THRESHOLD_PX;
        }
        if (currentView.controls.kind === 'tray' && currentView.controls.selected !== null) {
          return distance >= BOARD_DRAG_THRESHOLD_PX;
        }
        return false;
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        measureRects();
      },
      onPanResponderMove: (event, gesture) => {
        const { view: currentView } = latestRef.current;
        if (currentView.controls.kind === 'directions') {
          setSwipeHint(swipeToHexDirection(gesture.dx, gesture.dy, SWIPE_THRESHOLD_PX));
          return;
        }
        const x = gesture.moveX || event.nativeEvent.pageX;
        const y = gesture.moveY || event.nativeEvent.pageY;
        if (currentView.controls.kind === 'offer') {
          updateDragPreview(null, currentView.controls.item, x, y, 28);
        } else if (currentView.controls.kind === 'tray' && currentView.controls.selected !== null) {
          const item = currentView.controls.items[currentView.controls.selected];
          if (item != null) updateDragPreview(currentView.controls.selected, item, x, y, 28);
        }
      },
      onPanResponderRelease: (event, gesture) => {
        const { view: currentView, onIntent: dispatchIntent } = latestRef.current;
        if (currentView.controls.kind === 'directions') {
          setSwipeHint(null);
          const direction = swipeToHexDirection(gesture.dx, gesture.dy, SWIPE_THRESHOLD_PX);
          if (direction !== null) dispatchIntent({ type: 'direction', direction });
          return;
        }
        const x = gesture.moveX || event.nativeEvent.pageX;
        const y = gesture.moveY || event.nativeEvent.pageY;
        const idx = currentView.controls.kind === 'tray' ? currentView.controls.selected : null;
        finishDrag(idx, x, y, 28);
      },
      onPanResponderTerminate: () => {
        cancelDrag();
      },
    }),
  ).current;

  const finished = view.outcome !== 'playing';

  return (
    <View
      ref={screenRef}
      collapsable={false}
      style={styles.screen}
      onLayout={measureRects}
    >
      <View style={styles.header}>
        {onExit !== undefined && <Button id="game-exit" text={t('game.exit')} onPress={onExit} />}
        <View style={styles.scorePill}>
          <View style={styles.scoreLabelRow}>
            <Text style={styles.scoreLabel}>{t('game.score')}</Text>
            {view.levelId !== undefined && (
              <View style={styles.levelBadge}>
                <Text style={styles.levelBadgeText}>{view.levelId.toUpperCase()}</Text>
              </View>
            )}
          </View>
          <Animated.View style={{ transform: [{ scale: scoreScale }] }}>
            <Text testID="game-score" style={styles.scoreValue}>
              {view.score}
            </Text>
          </Animated.View>
        </View>
        <Button id="game-restart" text={t('game.restart')} onPress={onRestart} />
      </View>

      <View style={styles.boardStage}>
        <View
          ref={boardRef}
          collapsable={false}
          style={styles.board}
          testID="game-board"
          onLayout={event => {
            const { x, y, width, height } = event.nativeEvent.layout;
            if (width > 0 && height > 0) {
              setBoardSize(prev => (prev.width === width && prev.height === height ? prev : { width, height }));
              if (boardRectRef.current.width === 0) {
                boardRectRef.current = { x, y, width, height };
              }
            }
            measureRects();
          }}
          {...boardPanResponder.panHandlers}
        >
          <BoardRenderer viewModel={view.board} cellSize={BOARD_CELL_SIZE} onCellPress={coord => onIntent({ type: 'pressCell', coord })} />
          <BoardAnimationOverlay
            transition={view.lastTransition}
            container={boardSize}
            bounds={bounds}
            cellSize={BOARD_CELL_SIZE}
            t={t}
          />
          {swipeHint !== null && (
            <View style={styles.swipeBadge} pointerEvents="none" testID="swipe-direction-badge">
              <Text style={styles.swipeBadgeText}>{`${DIRECTION_ARROWS[swipeHint]} ${t(`direction.${swipeHint}`)}`}</Text>
            </View>
          )}
        </View>
      </View>

      <Text testID="game-hint" style={[styles.hint, view.hintKey === null && view.lastPoints > 0 && styles.hintPoints]}>
        {view.hintKey !== null ? t(view.hintKey) : view.lastPoints > 0 ? `+${view.lastPoints}` : ' '}
      </Text>

      <View style={styles.controlsDock}>
        <Controls
          controls={view.controls}
          t={t}
          onIntent={onIntent}
          draggingIndex={drag !== null && view.controls.kind === 'tray' ? drag.index : null}
          draggingOffer={drag !== null && view.controls.kind === 'offer'}
          onTrayDragStart={handleTrayDragStart}
          onTrayDragMove={handleTrayDragMove}
          onTrayDragEnd={handleTrayDragEnd}
          onOfferDragStart={handleOfferDragStart}
          onOfferDragMove={handleOfferDragMove}
          onOfferDragEnd={handleOfferDragEnd}
          onDragCancel={cancelDrag}
        />

        {(view.supportsUndo || view.supportsRedo) && (
          <View style={styles.history}>
            {view.supportsUndo && <Button id="game-undo" text={t('game.undo')} onPress={onUndo} disabled={!view.canUndo} variant="outline" />}
            {view.supportsRedo && <Button id="game-redo" text={t('game.redo')} onPress={onRedo} disabled={!view.canRedo} variant="outline" />}
          </View>
        )}
      </View>

      {drag !== null && (
        <View
          testID="drag-ghost"
          pointerEvents="none"
          style={[
            styles.ghost,
            {
              left: drag.x - GHOST_PIECE_SIZE / 2,
              top: drag.y - GHOST_PIECE_SIZE / 2,
            },
          ]}
        >
          <MiniBoard board={drag.item} size={GHOST_PIECE_SIZE} />
        </View>
      )}

      {view.targetReached && !targetSeen && !finished && (
        <View style={styles.overlay} testID="game-target">
          <View style={styles.modalCard}>
            <Text style={styles.modalIcon}>🎯</Text>
            <Text style={styles.title}>{t('game.targetReached')}</Text>
            <View style={styles.modalActions}>
              <Button id="game-continue" text={t('game.keepPlaying')} onPress={() => setTargetSeen(true)} variant="primary" />
            </View>
          </View>
        </View>
      )}

      {finished && (
        <View style={styles.overlay} testID={`game-${view.outcome}`}>
          <View style={styles.modalCard}>
            <Text style={styles.modalIcon}>{view.outcome === 'victory' ? '🏆' : '🎮'}</Text>
            <Text style={styles.title}>{t(view.outcome === 'victory' ? 'game.victory' : 'game.defeat')}</Text>
            <View style={styles.finalScoreBox}>
              <Text style={styles.subtitle}>
                {t('game.finalScore')} {view.score}
              </Text>
            </View>
            <View style={styles.modalActions}>
              {view.outcome === 'victory' && onNextLevel !== undefined && (
                <Button id="game-next-level" text={t('game.nextLevel')} onPress={onNextLevel} variant="primary" />
              )}
              <Button
                id="game-retry"
                text={t(view.outcome === 'victory' ? 'game.playAgain' : 'game.retry')}
                onPress={onRestart}
                variant={view.outcome === 'victory' && onNextLevel !== undefined ? 'dark' : 'primary'}
              />
              {onExit !== undefined && <Button id="game-back" text={t('game.exit')} onPress={onExit} variant="outline" />}
            </View>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 14, paddingVertical: 12, gap: 10, backgroundColor: '#eef2f7' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  scorePill: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: '#dde4ee',
    shadowColor: '#0f172a',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  scoreLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  scoreLabel: { fontSize: 11, fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5 },
  levelBadge: { backgroundColor: '#eff6ff', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  levelBadgeText: { fontSize: 10, fontWeight: '800', color: '#1d4ed8' },
  scoreValue: { fontSize: 26, fontWeight: '800', color: '#0f172a' },
  boardStage: {
    flex: 1,
    minHeight: 240,
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 8,
    borderWidth: 1.5,
    borderColor: '#dde4ee',
    shadowColor: '#0f172a',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  board: { flex: 1, position: 'relative' },
  swipeBadge: {
    position: 'absolute',
    top: 8,
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  swipeBadgeText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  hint: { textAlign: 'center', minHeight: 20, fontSize: 15, fontWeight: '700', color: '#d9480f' },
  hintPoints: { color: '#16a34a' },
  controlsDock: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 12,
    gap: 10,
    borderWidth: 1.5,
    borderColor: '#dde4ee',
    shadowColor: '#0f172a',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  history: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  button: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 13,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPrimary: { backgroundColor: '#1e88e5' },
  buttonOutline: { backgroundColor: '#f8fafc', borderWidth: 1.5, borderColor: '#cbd5e1' },
  disabled: { opacity: 0.35 },
  buttonText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  buttonOutlineText: { color: '#1e293b' },
  ghost: {
    position: 'absolute',
    width: GHOST_PIECE_SIZE,
    height: GHOST_PIECE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: 14,
    shadowColor: '#0f172a',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  modalIcon: { fontSize: 42 },
  title: { fontSize: 26, fontWeight: '800', color: '#0f172a', textAlign: 'center' },
  finalScoreBox: {
    backgroundColor: '#f1f5f9',
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  subtitle: { fontSize: 18, fontWeight: '700', color: '#334155', textAlign: 'center' },
  modalActions: { width: '100%', gap: 10, marginTop: 4 },
});
