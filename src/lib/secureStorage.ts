import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";

const CHUNK_SIZE = 1800; // Safely below Expo SecureStore's 2048-byte limit per key
const CHUNK_COUNT_SUFFIX = "__chunks";

function chunkKey(key: string, index: number): string {
  return `${key}_chunk_${index}`;
}

function isWebOrUnsupported(): boolean {
  return (
    typeof document !== "undefined" ||
    typeof SecureStore?.getItemAsync !== "function"
  );
}

/**
 * Encrypted storage adapter for Supabase auth sessions using iOS Keychain / Android Keystore.
 * Automatically chunks values exceeding 1800 chars so large JWT payloads never fail silently,
 * and falls back to AsyncStorage on Web where SecureStore is unavailable.
 */
export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    if (isWebOrUnsupported()) {
      return AsyncStorage.getItem(key);
    }

    try {
      const countStr = await SecureStore.getItemAsync(`${key}${CHUNK_COUNT_SUFFIX}`);
      if (countStr) {
        const count = parseInt(countStr, 10);
        if (!Number.isNaN(count) && count > 0) {
          const chunks: string[] = [];
          for (let i = 0; i < count; i++) {
            const part = await SecureStore.getItemAsync(chunkKey(key, i));
            if (part === null) return null;
            chunks.push(part);
          }
          return chunks.join("");
        }
      }

      const directValue = await SecureStore.getItemAsync(key);
      if (directValue !== null) {
        return directValue;
      }

      // One-time transparent migration from legacy AsyncStorage if user was already signed in
      const legacyValue = await AsyncStorage.getItem(key);
      if (legacyValue !== null) {
        await secureStorage.setItem(key, legacyValue);
        await AsyncStorage.removeItem(key).catch(() => {});
        return legacyValue;
      }

      return null;
    } catch (err) {
      console.warn("[secureStorage] getItem error:", err);
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    if (isWebOrUnsupported()) {
      await AsyncStorage.setItem(key, value);
      return;
    }

    try {
      await secureStorage.removeItem(key);

      if (value.length <= CHUNK_SIZE) {
        await SecureStore.setItemAsync(key, value);
        return;
      }

      const numChunks = Math.ceil(value.length / CHUNK_SIZE);
      for (let i = 0; i < numChunks; i++) {
        const slice = value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
        await SecureStore.setItemAsync(chunkKey(key, i), slice);
      }
      await SecureStore.setItemAsync(`${key}${CHUNK_COUNT_SUFFIX}`, String(numChunks));
    } catch (err) {
      console.warn("[secureStorage] setItem error:", err);
    }
  },

  async removeItem(key: string): Promise<void> {
    if (isWebOrUnsupported()) {
      await AsyncStorage.removeItem(key);
      return;
    }

    try {
      const countStr = await SecureStore.getItemAsync(`${key}${CHUNK_COUNT_SUFFIX}`);
      if (countStr) {
        const count = parseInt(countStr, 10);
        if (!Number.isNaN(count) && count > 0) {
          for (let i = 0; i < count; i++) {
            await SecureStore.deleteItemAsync(chunkKey(key, i)).catch(() => {});
          }
        }
        await SecureStore.deleteItemAsync(`${key}${CHUNK_COUNT_SUFFIX}`).catch(() => {});
      }
      await SecureStore.deleteItemAsync(key).catch(() => {});
      await AsyncStorage.removeItem(key).catch(() => {});
    } catch (err) {
      console.warn("[secureStorage] removeItem error:", err);
    }
  },
};
