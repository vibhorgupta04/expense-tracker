import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomTabInset, Spacing } from '@/constants/theme';

/**
 * Padding for a screen's content.
 * `tabbed` screens sit in the tab bar: on native they have no header (so they need the top inset
 * and room for the bottom tabs), on web the tab bar floats at the top.
 */
export function useScreenPadding(tabbed: boolean) {
  const insets = useSafeAreaInsets();
  const paddingHorizontal = Spacing.three;

  if (Platform.OS === 'web') {
    return { paddingHorizontal, paddingTop: tabbed ? Spacing.six + Spacing.three : Spacing.three, paddingBottom: Spacing.four };
  }

  return {
    paddingHorizontal,
    paddingTop: tabbed ? insets.top + Spacing.three : Spacing.three,
    paddingBottom: insets.bottom + (tabbed ? BottomTabInset : 0) + Spacing.three,
  };
}
