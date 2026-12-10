import { storage } from '@/lib/storage';

const ACCESS_KEY = 'auth.accessToken';
const REFRESH_KEY = 'auth.refreshToken';

export type Tokens = { accessToken: string; refreshToken: string };

export const tokenStorage = {
  async get(): Promise<Tokens | null> {
    const [accessToken, refreshToken] = await Promise.all([storage.get(ACCESS_KEY), storage.get(REFRESH_KEY)]);
    return accessToken && refreshToken ? { accessToken, refreshToken } : null;
  },
  async set(tokens: Tokens) {
    await Promise.all([storage.set(ACCESS_KEY, tokens.accessToken), storage.set(REFRESH_KEY, tokens.refreshToken)]);
  },
  async clear() {
    await Promise.all([storage.remove(ACCESS_KEY), storage.remove(REFRESH_KEY)]);
  },
};
