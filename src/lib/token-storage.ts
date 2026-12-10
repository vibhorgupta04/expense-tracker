import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const ACCESS_KEY = 'auth.accessToken';
const REFRESH_KEY = 'auth.refreshToken';

// SecureStore is native-only. On web we fall back to localStorage.
const isWeb = Platform.OS === 'web';

async function read(key: string) {
  if (isWeb) return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
  return SecureStore.getItemAsync(key);
}

async function write(key: string, value: string) {
  if (isWeb) return localStorage.setItem(key, value);
  return SecureStore.setItemAsync(key, value);
}

async function remove(key: string) {
  if (isWeb) return localStorage.removeItem(key);
  return SecureStore.deleteItemAsync(key);
}

export type Tokens = { accessToken: string; refreshToken: string };

export const tokenStorage = {
  async get(): Promise<Tokens | null> {
    const [accessToken, refreshToken] = await Promise.all([read(ACCESS_KEY), read(REFRESH_KEY)]);
    return accessToken && refreshToken ? { accessToken, refreshToken } : null;
  },
  async set(tokens: Tokens) {
    await Promise.all([write(ACCESS_KEY, tokens.accessToken), write(REFRESH_KEY, tokens.refreshToken)]);
  },
  async clear() {
    await Promise.all([remove(ACCESS_KEY), remove(REFRESH_KEY)]);
  },
};
