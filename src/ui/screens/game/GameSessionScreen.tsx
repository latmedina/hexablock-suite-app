import { useEffect, useMemo } from 'react';
import { ActivityIndicator, View } from 'react-native';
import type { StartGameInput } from '../../../application/use-cases/game/GameUseCases';
import type { GameSessionViewModel } from '../../../adapters/viewmodels/GameSessionViewModel';
import { GameScreen, type TranslateFn } from './GameScreen';
import { useGameSession } from './useGameSession';

export interface GameSessionScreenProps {
  /** `container.createGameSession` from src/main; the screen never builds use cases itself. */
  readonly createSession: () => GameSessionViewModel;
  readonly start: StartGameInput;
  readonly t: TranslateFn;
  readonly onNextLevel?: () => void;
  readonly onExit?: () => void;
}

/** Connects the ViewModel to GameScreen: one session per mounted screen, started on mount. */
export const GameSessionScreen = ({ createSession, start, t, onNextLevel, onExit }: GameSessionScreenProps) => {
  const session = useMemo(createSession, [createSession]);
  const view = useGameSession(session);

  // Leaving the screen keeps the score of an endless game as a high-score candidate.
  useEffect(() => () => void session.leave(), [session]);

  useEffect(() => {
    void session.start(start);
    // Restart only when the game, level or seed changes, not on every new props object.
  }, [session, start.gameId, start.level?.levelId, start.seed]);

  if (view === null) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator testID="game-loading" />
      </View>
    );
  }

  const handleExit =
    onExit === undefined
      ? undefined
      : () => {
          void session.leave().finally(onExit);
        };

  return (
    <GameScreen
      view={view}
      t={t}
      onIntent={intent => void session.dispatch(intent)}
      onPreview={(index, coord) => session.setPreview(index, coord)}
      onUndo={() => void session.undo()}
      onRedo={() => void session.redo()}
      onRestart={() => void session.restart()}
      {...(onNextLevel !== undefined && { onNextLevel })}
      {...(handleExit !== undefined && { onExit: handleExit })}
    />
  );
};
