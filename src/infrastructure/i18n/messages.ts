/**
 * UI texts in Spanish and English (I18N-01). Every visible string is a key; screens receive a
 * `t(key)` function and never hold literals. Add a key to BOTH languages; a missing key falls
 * back to the key itself, which a test catches.
 */
export type Language = 'es' | 'en';

const es = {
  'app.title': 'HexaBlock Suite',
  'app.subtitle': 'Elige un juego',
  'app.language': 'English',
  'game.hexa-lines': 'Hexa Lines',
  'game.hexa-lines.blurb': 'Coloca piezas y completa líneas en los 3 ejes.',
  'game.hexa-merge': 'Hexa Merge',
  'game.hexa-merge.blurb': 'Desliza y une fichas iguales hasta llegar a 2048.',
  'game.hexa-sort': 'Hexa Sort',
  'game.hexa-sort.blurb': 'Agrupa pilas por color; con 10 se borran.',
  'game.hexa-fit': 'Hexa Fit',
  'game.hexa-fit.blurb': 'Cubre la figura con todas las piezas.',
  'levels.choose': 'Elige un nivel',
  'levels.level': 'Nivel',
  'game.rotate': 'Rotar',
  'game.score': 'Puntaje',
  'game.restart': 'Reiniciar',
  'game.exit': 'Menú',
  'game.undo': 'Deshacer',
  'game.redo': 'Rehacer',
  'game.piece': 'Pieza',
  'game.nextStack': 'Siguiente pila: toca una celda vacía',
  'game.targetReached': '¡Llegaste a 2048!',
  'game.keepPlaying': 'Seguir jugando',
  'game.victory': '¡Ganaste!',
  'game.defeat': 'Fin de la partida',
  'game.finalScore': 'Puntaje final:',
  'game.nextLevel': 'Siguiente nivel',
  'game.playAgain': 'Jugar otra vez',
  'game.retry': 'Reintentar',
  'direction.NW': 'Arriba a la izquierda',
  'direction.NE': 'Arriba a la derecha',
  'direction.W': 'Izquierda',
  'direction.E': 'Derecha',
  'direction.SW': 'Abajo a la izquierda',
  'direction.SE': 'Abajo a la derecha',
  'input.pickPieceFirst': 'Primero elige una pieza',
  'move.cellOccupied': 'Esa celda está ocupada',
  'move.gameFinished': 'La partida terminó',
  'move.noChange': 'Nada se mueve en esa dirección',
  'move.noPiece': 'Esa pieza no existe',
  'move.outsideBoard': 'Se sale del tablero',
  'move.pieceDoesNotFit': 'No cabe ahí',
  'move.unknownDirection': 'Dirección no válida',
  'move.invalidRotation': 'Rotación no válida',
  'move.pieceAlreadyPlaced': 'Esa pieza ya está colocada',
  'move.pieceNotPlaced': 'Esa pieza no está colocada',
} as const;

export type MessageKey = keyof typeof es;

const en: Record<MessageKey, string> = {
  'app.title': 'HexaBlock Suite',
  'app.subtitle': 'Choose a game',
  'app.language': 'Español',
  'game.hexa-lines': 'Hexa Lines',
  'game.hexa-lines.blurb': 'Place pieces and complete lines on all 3 axes.',
  'game.hexa-merge': 'Hexa Merge',
  'game.hexa-merge.blurb': 'Slide and merge equal tiles up to 2048.',
  'game.hexa-sort': 'Hexa Sort',
  'game.hexa-sort.blurb': 'Group stacks by colour; 10 of a kind clear.',
  'game.hexa-fit': 'Hexa Fit',
  'game.hexa-fit.blurb': 'Cover the figure with every piece.',
  'levels.choose': 'Choose a level',
  'levels.level': 'Level',
  'game.rotate': 'Rotate',
  'game.score': 'Score',
  'game.restart': 'Restart',
  'game.exit': 'Menu',
  'game.undo': 'Undo',
  'game.redo': 'Redo',
  'game.piece': 'Piece',
  'game.nextStack': 'Next stack: tap an empty cell',
  'game.targetReached': 'You reached 2048!',
  'game.keepPlaying': 'Keep playing',
  'game.victory': 'You win!',
  'game.defeat': 'Game over',
  'game.finalScore': 'Final score:',
  'game.nextLevel': 'Next level',
  'game.playAgain': 'Play again',
  'game.retry': 'Try again',
  'direction.NW': 'Up left',
  'direction.NE': 'Up right',
  'direction.W': 'Left',
  'direction.E': 'Right',
  'direction.SW': 'Down left',
  'direction.SE': 'Down right',
  'input.pickPieceFirst': 'Pick a piece first',
  'move.cellOccupied': 'That cell is taken',
  'move.gameFinished': 'The game is over',
  'move.noChange': 'Nothing moves that way',
  'move.noPiece': 'That piece does not exist',
  'move.outsideBoard': 'It goes off the board',
  'move.pieceDoesNotFit': 'It does not fit there',
  'move.unknownDirection': 'Invalid direction',
  'move.invalidRotation': 'Invalid rotation',
  'move.pieceAlreadyPlaced': 'That piece is already placed',
  'move.pieceNotPlaced': 'That piece is not placed',
};

export const MESSAGES: Readonly<Record<Language, Readonly<Record<MessageKey, string>>>> = { es, en };

/** Returns the translator for a language; unknown keys come back unchanged. */
export const createTranslator =
  (language: Language) =>
  (key: string): string =>
    (MESSAGES[language] as Readonly<Record<string, string>>)[key] ?? key;
