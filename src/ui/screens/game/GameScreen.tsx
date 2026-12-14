import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ControlsView, MiniBoardView, PlayerIntent } from '../../../adapters/input/InputAdapter';
import type { GameScreenView } from '../../../adapters/viewmodels/GameSessionViewModel';
import type { HexCoord, HexDirection } from '../../../domain/geometry/HexCoord';
import { BoardRenderer, boardBounds, screenPointToHex, swipeToHexDirection } from '../../components/board';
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
const GHOST_BOX_SIZE = 92;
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

const Button = ({ id, text, onPress, disabled = false }: { id: string; text: string; onPress: () => void; disabled?: boolean }) => (
  <Pressable
    testID={id}
    accessibilityRole="button"
    disabled={disabled}
    onPress={onPress}
    style={[styles.button, disabled && styles.disabled]}
  >
    <Text style={styles.buttonText}>{text}</Text>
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
        {...(controls.rulesKey !== undefined && { rules: t(controls.rulesKey) })}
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
 * (drag-and-drop with live green/red placement preview for tray & offer games, 6-direction swipe
 * on the board for slide games) while keeping tap controls accessible. Never asks which game runs.
 */
export const GameScreen = ({ view, t, onIntent, onPreview, onUndo, onRedo, onRestart, onNextLevel, onExit }: GameScreenProps) => {
  const [targetSeen, setTargetSeen] = useState(false);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [swipeHint, setSwipeHint] = useState<HexDirection | null>(null);

  const screenRef = useRef<ComponentRef<typeof View>>(null);
  const boardRef = useRef<ComponentRef<typeof View>>(null);
  const screenOriginRef = useRef<{ readonly x: number; readonly y: number }>({ x: 0, y: 0 });
  const boardRectRef = useRef<Rect>({ x: 0, y: 0, width: 0, height: 0 });

  const bounds = useMemo(
    () => boardBounds(view.board.cells.map(cell => cell.coord), BOARD_CELL_SIZE),
    [view.board],
  );

  const latestRef = useRef({ view, bounds, onIntent, onPreview });
  latestRef.current = { view, bounds, onIntent, onPreview };

  useEffect(() => {
    if (!view.targetReached) setTargetSeen(false);
  }, [view.targetReached]);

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
  const ghostBorderStyle =
    view.previewValid === true
      ? styles.ghostValid
      : view.previewValid === false
        ? styles.ghostInvalid
        : styles.ghostNeutral;

  return (
    <View
      ref={screenRef}
      collapsable={false}
      style={styles.screen}
      onLayout={measureRects}
    >
      <View style={styles.header}>
        {onExit !== undefined && <Button id="game-exit" text={t('game.exit')} onPress={onExit} />}
        <View style={styles.score}>
          <Text style={styles.scoreLabel}>{t('game.score')}</Text>
          <Text testID="game-score" style={styles.scoreValue}>
            {view.score}
          </Text>
        </View>
        <Button id="game-restart" text={t('game.restart')} onPress={onRestart} />
      </View>

      <View
        ref={boardRef}
        collapsable={false}
        style={styles.board}
        testID="game-board"
        onLayout={event => {
          const { x, y, width, height } = event.nativeEvent.layout;
          if (boardRectRef.current.width === 0 && width > 0 && height > 0) {
            boardRectRef.current = { x, y, width, height };
          }
          measureRects();
        }}
        {...boardPanResponder.panHandlers}
      >
        <BoardRenderer viewModel={view.board} cellSize={BOARD_CELL_SIZE} onCellPress={coord => onIntent({ type: 'pressCell', coord })} />
        {swipeHint !== null && (
          <View style={styles.swipeBadge} pointerEvents="none" testID="swipe-direction-badge">
            <Text style={styles.swipeBadgeText}>{`${DIRECTION_ARROWS[swipeHint]} ${t(`direction.${swipeHint}`)}`}</Text>
          </View>
        )}
      </View>

      <Text testID="game-hint" style={styles.hint}>
        {view.hintKey !== null ? t(view.hintKey) : view.lastPoints > 0 ? `+${view.lastPoints}` : ' '}
      </Text>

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
          {view.supportsUndo && <Button id="game-undo" text={t('game.undo')} onPress={onUndo} disabled={!view.canUndo} />}
          {view.supportsRedo && <Button id="game-redo" text={t('game.redo')} onPress={onRedo} disabled={!view.canRedo} />}
        </View>
      )}

      {drag !== null && (
        <View
          testID="drag-ghost"
          pointerEvents="none"
          style={[
            styles.ghost,
            ghostBorderStyle,
            {
              left: drag.x - GHOST_BOX_SIZE / 2,
              top: drag.y - GHOST_BOX_SIZE / 2,
            },
          ]}
        >
          <MiniBoard board={drag.item} size={74} />
        </View>
      )}

      {view.targetReached && !targetSeen && !finished && (
        <View style={styles.overlay} testID="game-target">
          <Text style={styles.title}>{t('game.targetReached')}</Text>
          <Button id="game-continue" text={t('game.keepPlaying')} onPress={() => setTargetSeen(true)} />
        </View>
      )}

      {finished && (
        <View style={styles.overlay} testID={`game-${view.outcome}`}>
          <Text style={styles.title}>{t(view.outcome === 'victory' ? 'game.victory' : 'game.defeat')}</Text>
          <Text style={styles.subtitle}>
            {t('game.finalScore')} {view.score}
          </Text>
          {view.outcome === 'victory' && onNextLevel !== undefined && (
            <Button id="game-next-level" text={t('game.nextLevel')} onPress={onNextLevel} />
          )}
          <Button id="game-retry" text={t(view.outcome === 'victory' ? 'game.playAgain' : 'game.retry')} onPress={onRestart} />
          {onExit !== undefined && <Button id="game-back" text={t('game.exit')} onPress={onExit} />}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 16, gap: 12, backgroundColor: '#f4f6fa' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  score: { alignItems: 'center' },
  scoreLabel: { fontSize: 13, color: '#5b6573' },
  scoreValue: { fontSize: 32, fontWeight: '800', color: '#1f2933' },
  board: { flex: 1, minHeight: 240, position: 'relative' },
  swipeBadge: {
    position: 'absolute',
    top: 8,
    alignSelf: 'center',
    backgroundColor: 'rgba(31, 41, 51, 0.85)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  swipeBadgeText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  hint: { textAlign: 'center', minHeight: 22, fontSize: 16, fontWeight: '600', color: '#d9480f' },
  history: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  button: { minHeight: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#1f2933', alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.35 },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  ghost: {
    position: 'absolute',
    width: GHOST_BOX_SIZE,
    height: GHOST_BOX_SIZE,
    borderRadius: 18,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  ghostValid: { borderColor: '#16a34a', backgroundColor: 'rgba(22, 163, 74, 0.14)' },
  ghostInvalid: { borderColor: '#dc2626', backgroundColor: 'rgba(220, 38, 38, 0.16)' },
  ghostNeutral: { borderColor: '#64748b', backgroundColor: 'rgba(255, 255, 255, 0.9)' },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(244,246,250,0.94)', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  title: { fontSize: 30, fontWeight: '800', color: '#1f2933', textAlign: 'center' },
  subtitle: { fontSize: 18, color: '#3e4651' },
});
