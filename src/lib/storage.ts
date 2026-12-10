import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// SecureStore is native-only. On web we fall back to localStorage.
const isWeb = Platform.OS === 'web';

export const storage = {
  async get(key: string) {
    if (isWeb) return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
    return SecureStore.getItemAsync(key);
  },
  async set(key: string, value: string) {
    if (isWeb) return localStorage.setItem(key, value);
    return SecureStore.setItemAsync(key, value);
  },
  async remove(key: string) {
    if (isWeb) return localStorage.removeItem(key);
    return SecureStore.deleteItemAsync(key);
  },
};
