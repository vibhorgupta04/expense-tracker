import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/context/session';

export default function AccountScreen() {
  const { user, signOut } = useSession();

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

      <Button title="Sign out" variant="secondary" onPress={signOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Spacing.three },
  details: { flex: 1, gap: Spacing.half },
});
