import { useSyncExternalStore } from 'react';
import type { GameScreenView, GameSessionViewModel } from '../../../adapters/viewmodels/GameSessionViewModel';

/** Subscribes a component to a GameSessionViewModel; re-renders on every published view. */
export const useGameSession = (session: GameSessionViewModel): GameScreenView | null =>
  useSyncExternalStore(
    listener => session.subscribe(listener),
    () => session.view,
  );
