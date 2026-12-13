import { useRef, type ReactNode } from 'react';
import { PanResponder, View, type StyleProp, type ViewStyle } from 'react-native';

export interface DragCallbacks {
  readonly onDragStart?: (pageX: number, pageY: number) => void;
  readonly onDragMove?: (pageX: number, pageY: number) => void;
  readonly onDragEnd?: (pageX: number, pageY: number) => void;
  readonly onDragCancel?: () => void;
}

export interface DraggableSlotProps extends DragCallbacks {
  readonly disabled?: boolean;
  readonly style?: StyleProp<ViewStyle>;
  readonly children: ReactNode;
}

const DRAG_THRESHOLD_PX = 8;

/**
 * Wraps a control so short taps (< 8 px) pass through to its Pressable child while drags claim
 * the gesture via a stable PanResponder (never dropped during live preview re-renders).
 */
export const DraggableSlot = ({
  disabled = false,
  onDragStart,
  onDragMove,
  onDragEnd,
  onDragCancel,
  style,
  children,
}: DraggableSlotProps) => {
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  const callbacksRef = useRef<DragCallbacks>({
    ...(onDragStart !== undefined ? { onDragStart } : {}),
    ...(onDragMove !== undefined ? { onDragMove } : {}),
    ...(onDragEnd !== undefined ? { onDragEnd } : {}),
    ...(onDragCancel !== undefined ? { onDragCancel } : {}),
  });
  callbacksRef.current = {
    ...(onDragStart !== undefined ? { onDragStart } : {}),
    ...(onDragMove !== undefined ? { onDragMove } : {}),
    ...(onDragEnd !== undefined ? { onDragEnd } : {}),
    ...(onDragCancel !== undefined ? { onDragCancel } : {}),
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gesture) =>
        !disabledRef.current &&
        callbacksRef.current.onDragMove !== undefined &&
        Math.hypot(gesture.dx, gesture.dy) >= DRAG_THRESHOLD_PX,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event, gesture) => {
        const x = gesture.moveX || event.nativeEvent.pageX;
        const y = gesture.moveY || event.nativeEvent.pageY;
        callbacksRef.current.onDragStart?.(x, y);
      },
      onPanResponderMove: (event, gesture) => {
        const x = gesture.moveX || event.nativeEvent.pageX;
        const y = gesture.moveY || event.nativeEvent.pageY;
        callbacksRef.current.onDragMove?.(x, y);
      },
      onPanResponderRelease: (event, gesture) => {
        const x = gesture.moveX || event.nativeEvent.pageX;
        const y = gesture.moveY || event.nativeEvent.pageY;
        callbacksRef.current.onDragEnd?.(x, y);
      },
      onPanResponderTerminate: () => {
        callbacksRef.current.onDragCancel?.();
      },
    }),
  ).current;

  return (
    <View style={style} {...panResponder.panHandlers}>
      {children}
    </View>
  );
};
