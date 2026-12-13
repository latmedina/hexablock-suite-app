import type { StartGameInput } from '../../../src/application/use-cases/game/GameUseCases';
import type { FakeMove } from '../../doubles/FakeVariant';

/**
 * Layer 3 — Object Mother for generic game use case commands.
 * Static factories returning fresh commands on every call.
 */
export class GameUseCasesMother {
  static startFakeGame(seed = 7): StartGameInput {
    return { gameId: 'fake-game', seed };
  }

  static startUnknownGame(): StartGameInput {
    return { gameId: 'hexa-nothing' };
  }

  static startWithWrongGameLevel(): StartGameInput {
    return {
      gameId: 'fake-game',
      level: { gameId: 'hexa-sort', levelId: 'sort-01', order: 1, version: 1, spec: {} },
    };
  }

  static moveAt(q: number, r: number): FakeMove {
    return { at: { q, r }, label: `${q}${r}` };
  }
}
