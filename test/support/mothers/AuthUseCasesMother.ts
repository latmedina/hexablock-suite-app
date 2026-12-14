import type {
  LoginInput,
  RegisterInput,
} from '../../../src/application/use-cases/auth/AuthUseCases';
import type { RemoteAuthResponse } from '../../../src/application/ports';
import type { LevelDefinition } from '../../../src/domain/IVariantFactory';

/**
 * Layer 3 — Object Mother for Auth & Remote-Level Refresh Use Cases.
 * Static factories returning fresh immutable inputs and responses per call.
 */
export class AuthUseCasesMother {
  static loginCommand(): LoginInput {
    return {
      email: 'player@hexablock.dev',
      password: 'SuperSecretPassword123',
    };
  }

  static registerCommand(username = 'HexaChamp'): RegisterInput {
    return {
      email: 'newplayer@hexablock.dev',
      password: 'SuperSecretPassword123',
      username,
    };
  }

  static authResponse(
    overrides: Partial<RemoteAuthResponse['user']> = {},
  ): RemoteAuthResponse {
    return {
      accessToken: 'jwt-secret-token-xyz',
      user: {
        id: 'u-100',
        email: 'player@hexablock.dev',
        role: 'player',
        createdAt: '2026-12-13T00:00:00.000Z',
        ...overrides,
      },
    };
  }

  static remoteSortLevel(): LevelDefinition<unknown> {
    return {
      gameId: 'hexa-sort',
      levelId: 'sort-01',
      order: 1,
      version: 2,
      spec: { targetClears: 3 },
    };
  }
}
