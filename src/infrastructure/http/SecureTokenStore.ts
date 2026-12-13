import type { IKeyValueStorage, ITokenStore } from '../../application/ports';

/** Subset of expo-secure-store used for JWT persistence. */
export interface SecureStoreBackend {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

const DEFAULT_TOKEN_KEY = 'hexablock.jwt.v1';

/** Layer 4 adapter storing the JWT in expo-secure-store (never plain AsyncStorage). */
export class SecureTokenStore implements ITokenStore {
  constructor(
    private readonly backend: SecureStoreBackend,
    private readonly storageKey = DEFAULT_TOKEN_KEY,
  ) {}

  async load(): Promise<string | undefined> {
    const token = await this.backend.getItemAsync(this.storageKey);
    return token !== null && token.length > 0 ? token : undefined;
  }

  save(token: string): Promise<void> {
    return this.backend.setItemAsync(this.storageKey, token);
  }

  clear(): Promise<void> {
    return this.backend.deleteItemAsync(this.storageKey);
  }
}

/**
 * Fallback ITokenStore adapter over IKeyValueStorage for Expo Go / builds without
 * native expo-secure-store installed. Swap in SecureTokenStore with expo-secure-store
 * when native keystore support is enabled.
 */
export class KeyValueTokenStore implements ITokenStore {
  constructor(
    private readonly storage: IKeyValueStorage,
    private readonly storageKey = DEFAULT_TOKEN_KEY,
  ) {}

  async load(): Promise<string | undefined> {
    const token = await this.storage.getItem(this.storageKey);
    return token !== null && token.length > 0 ? token : undefined;
  }

  save(token: string): Promise<void> {
    return this.storage.setItem(this.storageKey, token);
  }

  clear(): Promise<void> {
    return this.storage.removeItem(this.storageKey);
  }
}

/** In-memory ITokenStore for tests and guest mode. */
export class InMemoryTokenStore implements ITokenStore {
  private value: string | undefined;

  load(): Promise<string | undefined> {
    return Promise.resolve(this.value);
  }

  save(token: string): Promise<void> {
    this.value = token;
    return Promise.resolve();
  }

  clear(): Promise<void> {
    this.value = undefined;
    return Promise.resolve();
  }
}
