import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAppearance, type AppearancePreference } from '@/context/appearance';
import { useSession } from '@/context/session';

const APPEARANCE_OPTIONS: { value: AppearancePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export default function AccountScreen() {
  const { user, signOut } = useSession();
  const { preference, setPreference } = useAppearance();

  return (
    <Screen tabbed>
      <ThemedText type="subtitle">Account</ThemedText>

      <ThemedView type="backgroundElement" style={styles.card}>
        <Avatar name={user?.name ?? ''} size={56} />
        <View style={styles.details}>
          <ThemedText type="default">{user?.name}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {user?.email}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            +91 {user?.mobile}
          </ThemedText>
        </View>
      </ThemedView>

      <View style={styles.section}>
        <ThemedText type="small" themeColor="textSecondary">
          Appearance
        </ThemedText>
        <View style={styles.options}>
          {APPEARANCE_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={preference === option.value}
              onPress={() => setPreference(option.value)}
            />
          ))}
        </View>
      </View>

      <Button title="Sign out" variant="secondary" onPress={signOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Spacing.three },
  details: { flex: 1, gap: Spacing.half },
  section: { gap: Spacing.two },
  options: { flexDirection: 'row', gap: Spacing.two },
});
