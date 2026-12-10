import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { api, ApiError, setSessionExpiredHandler } from '@/lib/api';
import { queryClient } from '@/lib/query-client';
import { tokenStorage, type Tokens } from '@/lib/token-storage';

export type User = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  avatar: string | null;
};

type AuthResponse = { user: User } & Tokens;

export type SignUpInput = { name: string; email: string; mobile: string; password: string };

type SessionValue = {
  user: User | null;
  /** True until the stored session has been checked on app start. */
  isLoading: boolean;
  /** `identifier` is an email address or a mobile number. */
  signIn: (identifier: string, password: string) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider />');
  return value;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore the session on app start.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (await tokenStorage.get()) {
          const { user } = await api<{ user: User }>('/auth/me');
          if (!cancelled) setUser(user);
        }
      } catch (e) {
        // Rejected credentials -> forget them. Network errors keep the tokens for next launch.
        if (e instanceof ApiError && e.status === 401) await tokenStorage.clear();
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // If a token refresh fails mid-session, drop back to the sign-in screen.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      queryClient.clear();
      setUser(null);
    });
    return () => setSessionExpiredHandler(null);
  }, []);

  const startSession = useCallback(async ({ user, accessToken, refreshToken }: AuthResponse) => {
    await tokenStorage.set({ accessToken, refreshToken });
    setUser(user);
  }, []);

  const signIn = useCallback(
    async (identifier: string, password: string) => {
      const res = await api<AuthResponse>('/auth/login', { method: 'POST', body: { identifier, password }, auth: false });
      await startSession(res);
    },
    [startSession],
  );

  const signUp = useCallback(
    async (input: SignUpInput) => {
      const res = await api<AuthResponse>('/auth/register', { method: 'POST', body: input, auth: false });
      await startSession(res);
    },
    [startSession],
  );

  const signOut = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      // Offline or already expired: still sign out locally.
    }
    await tokenStorage.clear();
    queryClient.clear();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, isLoading, signIn, signUp, signOut }),
    [user, isLoading, signIn, signUp, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
