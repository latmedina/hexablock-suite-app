/**
 * Native modules that do not exist under Jest. The app shell (App.tsx) uses them, so UI tests that
 * render it need stand-ins: AsyncStorage keeps data in a Map, and the audio player does nothing.
 * Plain functions (not jest.fn) so `jest.restoreAllMocks()` in a test cannot erase them.
 * Storage is cleared before every test so tests stay independent.
 */
jest.mock('@react-native-async-storage/async-storage', () => {
  const data = new Map<string, string>();
  const storage = {
    getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: string) => void data.set(key, value),
    removeItem: async (key: string) => void data.delete(key),
    clear: async () => data.clear(),
    getAllKeys: async () => [...data.keys()],
  };
  return { __esModule: true, default: storage, ...storage };
});

jest.mock('expo-audio', () => {
  const noop = (): void => undefined;
  const player = () => ({ play: noop, pause: noop, seekTo: async () => undefined, replace: noop, remove: noop, loop: false, volume: 1 });
  return { createAudioPlayer: player, setAudioModeAsync: async () => undefined };
});

beforeEach(async () => {
  const storage = jest.requireMock<{ clear: () => Promise<void> }>('@react-native-async-storage/async-storage');
  await storage.clear();
});
