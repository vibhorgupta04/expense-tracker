import { Link } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { errorMessage } from '@/lib/error-message';
import { useGroups, type Group } from '@/lib/groups';

function memberSummary(group: Group) {
  const names = group.members.map((m) => m.name.split(' ')[0]);
  return names.length <= 3 ? names.join(', ') : `${names.slice(0, 3).join(', ')} +${names.length - 3}`;
}

function GroupRow({ group }: { group: Group }) {
  return (
    <Link href={{ pathname: '/group/[id]', params: { id: group.id } }} asChild>
      <Pressable accessibilityRole="button" style={({ pressed }) => pressed && styles.pressed}>
        <ThemedView type="backgroundElement" style={styles.row}>
          <Avatar name={group.name} size={44} />
          <View style={styles.rowText}>
            <ThemedText type="default" numberOfLines={1}>
              {group.name}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              {memberSummary(group)}
            </ThemedText>
          </View>
        </ThemedView>
      </Pressable>
    </Link>
  );
}

export default function GroupsScreen() {
  const { data: groups, isPending, error, refetch } = useGroups();
  const [refreshing, setRefreshing] = useState(false);

  async function onRefresh() {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }

  return (
    <Screen tabbed refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <View style={styles.header}>
        <ThemedText type="subtitle">Groups</ThemedText>
        <Link href="/group/new" asChild>
          <Button title="New group" style={styles.newButton} />
        </Link>
      </View>

      {isPending ? (
        <ActivityIndicator style={styles.center} />
      ) : error && !groups ? (
        <View style={styles.center}>
          <ErrorText>{errorMessage(error)}</ErrorText>
          <Button title="Try again" variant="secondary" onPress={() => refetch()} />
        </View>
      ) : groups.length === 0 ? (
        <ThemedView type="backgroundElement" style={styles.empty}>
          <ThemedText type="smallBold">No groups yet</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Create a group for a trip, your flat or a night out, then add friends to it.
          </ThemedText>
        </ThemedView>
      ) : (
        groups.map((group) => <GroupRow key={group.id} group={group} />)
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.three },
  newButton: { minHeight: 40, paddingHorizontal: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Spacing.three },
  rowText: { flex: 1, gap: Spacing.half },
  empty: { gap: Spacing.two, padding: Spacing.four, borderRadius: Spacing.four },
  center: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.five },
  pressed: { opacity: 0.7 },
});
