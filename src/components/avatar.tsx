import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const theme = useTheme();

  return (
    <View
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.backgroundSelected }]}>
      <ThemedText type="smallBold">{name.trim().charAt(0).toUpperCase() || '?'}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
});
