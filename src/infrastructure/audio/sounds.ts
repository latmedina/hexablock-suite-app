import type { SoundId } from '../../application/ports/audio';

/** Bundled sounds, synthesised by scripts/generate-sounds.py (original, MIT, nothing to attribute). */
export const EFFECTS: Readonly<Record<SoundId, number>> = {
  tap: require('../../../assets/audio/tap.mp3'),
  place: require('../../../assets/audio/place.mp3'),
  line: require('../../../assets/audio/line.mp3'),
  merge: require('../../../assets/audio/merge.mp3'),
  stack: require('../../../assets/audio/stack.mp3'),
  invalid: require('../../../assets/audio/invalid.mp3'),
  victory: require('../../../assets/audio/victory.mp3'),
  defeat: require('../../../assets/audio/defeat.mp3'),
};

export const MUSIC: number = require('../../../assets/audio/music.mp3');
