import { useAppearance } from '@/context/appearance';
import { useSystemColorScheme } from '@/hooks/use-system-color-scheme';

/** The scheme the app should render in: the user's appearance choice, or the system's. */
export function useColorScheme(): 'light' | 'dark' {
  const { preference } = useAppearance();
  const system = useSystemColorScheme();

  if (preference !== 'system') return preference;
  return system === 'dark' ? 'dark' : 'light';
}
