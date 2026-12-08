import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ControlsView, PlayerIntent } from '../../../adapters/input/InputAdapter';
import type { GameScreenView } from '../../../adapters/viewmodels/GameSessionViewModel';
import { BoardRenderer } from '../../components/board';
import { DirectionPad, OfferControls, TrayControls } from '../../components/controls';

export type TranslateFn = (key: string) => string;

export interface GameScreenProps {
  readonly view: GameScreenView;
  /** i18n translator: every visible text is a key (ES/EN), never a literal. */
  readonly t: TranslateFn;
  readonly onIntent: (intent: PlayerIntent) => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly onRestart: () => void;
  /** Present only when the level has a next one (level games). */
  readonly onNextLevel?: () => void;
  readonly onExit?: () => void;
}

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

const Controls = ({ controls, t, onIntent }: { controls: ControlsView; t: TranslateFn; onIntent: (intent: PlayerIntent) => void }) => {
  if (controls.kind === 'tray') {
    return (
      <TrayControls
        items={controls.items}
        selected={controls.selected}
        onSelect={index => onIntent({ type: 'selectItem', index })}
        label={index => `${t('game.piece')} ${index + 1}`}
        {...(controls.rotatable === true && { rotate: { text: t('game.rotate'), onRotate: () => onIntent({ type: 'rotate' }) } })}
      />
    );
  }
  if (controls.kind === 'offer') return <OfferControls item={controls.item} caption={t('game.nextStack')} />;
  return (
    <DirectionPad
      directions={controls.directions}
      onDirection={direction => onIntent({ type: 'direction', direction })}
      label={direction => t(`direction.${direction}`)}
    />
  );
};

/**
 * The one game screen for every variant (UI-04). It draws a GameScreenView: board, controls
 * chosen by their kind, score, undo/redo when the game has them, and the victory / defeat
 * panels. It never asks which game it is showing.
 */
export const GameScreen = ({ view, t, onIntent, onUndo, onRedo, onRestart, onNextLevel, onExit }: GameScreenProps) => {
  const [targetSeen, setTargetSeen] = useState(false);
  useEffect(() => {
    if (!view.targetReached) setTargetSeen(false);
  }, [view.targetReached]);
  const finished = view.outcome !== 'playing';

  return (
    <View style={styles.screen}>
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

      <View style={styles.board} testID="game-board">
        <BoardRenderer viewModel={view.board} onCellPress={coord => onIntent({ type: 'pressCell', coord })} />
      </View>

      <Text testID="game-hint" style={styles.hint}>
        {view.hintKey !== null ? t(view.hintKey) : view.lastPoints > 0 ? `+${view.lastPoints}` : ' '}
      </Text>

      <Controls controls={view.controls} t={t} onIntent={onIntent} />

      {(view.supportsUndo || view.supportsRedo) && (
        <View style={styles.history}>
          {view.supportsUndo && <Button id="game-undo" text={t('game.undo')} onPress={onUndo} disabled={!view.canUndo} />}
          {view.supportsRedo && <Button id="game-redo" text={t('game.redo')} onPress={onRedo} disabled={!view.canRedo} />}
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
  board: { flex: 1, minHeight: 240 },
  hint: { textAlign: 'center', minHeight: 22, fontSize: 16, fontWeight: '600', color: '#d9480f' },
  history: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  button: { minHeight: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#1f2933', alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.35 },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(244,246,250,0.94)', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  title: { fontSize: 30, fontWeight: '800', color: '#1f2933', textAlign: 'center' },
  subtitle: { fontSize: 18, color: '#3e4651' },
});
