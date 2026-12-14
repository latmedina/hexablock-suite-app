import type { ISessionController, ITokenStore } from '../../application/ports';

/**
 * Adapter implementing ISessionController backed by an injected ITokenStore
 * (expo-secure-store in production, InMemoryTokenStore in tests).
 */
export class SessionManager implements ISessionController {
  private currentToken: string | undefined;

  constructor(private readonly store: ITokenStore) {}

  async restore(): Promise<void> {
    this.currentToken = await this.store.load();
  }

  async setToken(token: string): Promise<void> {
    this.currentToken = token;
    await this.store.save(token);
  }

  async clear(): Promise<void> {
    this.currentToken = undefined;
    await this.store.clear();
  }

  isAuthenticated(): boolean {
    return this.currentToken !== undefined && this.currentToken.length > 0;
  }

  token(): string | undefined {
    return this.currentToken;
  }
}
