import AsyncStorage from '@react-native-async-storage/async-storage';
import { AsyncStorageProgressRepository } from '../../adapters/repositories/AsyncStorageProgressRepository';
import type { IKeyValueStorage, IProgressRepository } from '../../application/ports';

/** Layer 4 adapter wrapping React Native AsyncStorage behind IKeyValueStorage. */
export class ReactNativeAsyncStorage implements IKeyValueStorage {
  getItem(key: string): Promise<string | null> {
    return AsyncStorage.getItem(key);
  }

  setItem(key: string, value: string): Promise<void> {
    return AsyncStorage.setItem(key, value);
  }

  removeItem(key: string): Promise<void> {
    return AsyncStorage.removeItem(key);
  }
}

/** Creates the production AsyncStorage-backed IProgressRepository. */
export const createLocalProgressRepository = (
  storage: IKeyValueStorage = new ReactNativeAsyncStorage(),
): IProgressRepository => new AsyncStorageProgressRepository(storage);
