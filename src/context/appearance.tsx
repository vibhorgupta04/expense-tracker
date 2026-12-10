import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { Appearance, Platform } from 'react-native';

import { storage } from '@/lib/storage';

export type AppearancePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'settings.appearance';

type AppearanceValue = {
  preference: AppearancePreference;
  setPreference: (preference: AppearancePreference) => void;
};

const AppearanceContext = createContext<AppearanceValue | null>(null);

function isPreference(value: string | null): value is AppearancePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

// On native, overriding the app-wide scheme also themes native UI (tab bar, alerts, keyboard).
// react-native-web has no override, so web relies on `useColorScheme` reading the preference.
function applyToNative(preference: AppearancePreference) {
  if (Platform.OS === 'web') return;
  Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
}

export function AppearanceProvider({ children }: PropsWithChildren) {
  const [preference, setPreferenceState] = useState<AppearancePreference>('system');

  useEffect(() => {
    storage.get(STORAGE_KEY).then((stored) => {
      if (!isPreference(stored)) return;
      applyToNative(stored);
      setPreferenceState(stored);
    });
  }, []);

  const setPreference = useCallback((next: AppearancePreference) => {
    applyToNative(next);
    setPreferenceState(next);
    storage.set(STORAGE_KEY, next);
  }, []);

  const value = useMemo(() => ({ preference, setPreference }), [preference, setPreference]);

  return <AppearanceContext value={value}>{children}</AppearanceContext>;
}

export function useAppearance() {
  const value = use(AppearanceContext);
  if (!value) throw new Error('useAppearance must be used inside AppearanceProvider');
  return value;
}
