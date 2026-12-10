import { ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';

import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useScreenPadding } from '@/hooks/use-screen-padding';

type ScreenProps = ScrollViewProps & {
  /** Set for screens shown inside the tab bar. */
  tabbed?: boolean;
};

export function Screen({ tabbed = false, children, contentContainerStyle, ...rest }: ScreenProps) {
  const padding = useScreenPadding(tabbed);

  return (
    <ThemedView style={styles.flex}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, padding, contentContainerStyle]}
        {...rest}>
        <View style={styles.column}>{children}</View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1 },
  column: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', gap: Spacing.three },
});
