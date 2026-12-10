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
import { useSession } from '@/context/session';
import { errorMessage } from '@/lib/error-message';
import { useActivity, type ActivityItem } from '@/lib/friends';
import type { LiteUser } from '@/lib/groups';
import { formatINR } from '@/lib/money';

function when(iso: string) {
  const date = new Date(iso);
  const sameDay = date.toDateString() === new Date().toDateString();
  return sameDay
    ? `Today, ${date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`
    : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function Effect({ item, myId }: { item: ActivityItem; myId: string }) {
  if (item.type === 'settlement') {
    if (item.to.id === myId) return <ThemedText type="small" themeColor="owed">You received {formatINR(item.amountPaise)}</ThemedText>;
    if (item.from.id === myId) return <ThemedText type="small" themeColor="owe">You paid {formatINR(item.amountPaise)}</ThemedText>;
    return null;
  }
  if (!item.involved) return <ThemedText type="small" themeColor="textSecondary">You are not involved</ThemedText>;
  if (item.myPaise > 0) return <ThemedText type="small" themeColor="owed">You get back {formatINR(item.myPaise)}</ThemedText>;
  if (item.myPaise < 0) return <ThemedText type="small" themeColor="owe">You owe {formatINR(-item.myPaise)}</ThemedText>;
  return <ThemedText type="small" themeColor="textSecondary">You paid for yourself</ThemedText>;
}

function ActivityRow({ item, myId }: { item: ActivityItem; myId: string }) {
  const name = (u: LiteUser, you = 'You') => (u.id === myId ? you : u.name);
  const bold = (text: string) => (
    <ThemedText type="default" style={styles.bold}>
      {text}
    </ThemedText>
  );

  return (
    <Link href={{ pathname: '/group/[id]', params: { id: item.group.id } }} asChild>
      <Pressable accessibilityRole="button" style={({ pressed }) => pressed && styles.pressed}>
        <ThemedView type="backgroundElement" style={styles.row}>
          <Avatar name={item.actor.name} size={40} />
          <View style={styles.text}>
            <ThemedText type="default">
              {item.type === 'expense' ? (
                <>
                  {bold(name(item.actor))} added {bold(`“${item.description}”`)} in {bold(`“${item.group.name}”`)}.
                </>
              ) : (
                <>
                  {bold(name(item.from))} paid {bold(name(item.to, 'you'))} {formatINR(item.amountPaise)} in{' '}
                  {bold(`“${item.group.name}”`)}.
                </>
              )}
            </ThemedText>
            <Effect item={item} myId={myId} />
            <ThemedText type="small" themeColor="textSecondary">
              {when(item.createdAt)}
            </ThemedText>
          </View>
        </ThemedView>
      </Pressable>
    </Link>
  );
}

export default function ActivityScreen() {
  const { user } = useSession();
  const { data: activity, isPending, error, refetch } = useActivity();
  const [refreshing, setRefreshing] = useState(false);

  async function onRefresh() {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }

  return (
    <Screen tabbed refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <ThemedText type="subtitle">Activity</ThemedText>

      {isPending ? (
        <ActivityIndicator style={styles.center} />
      ) : error && !activity ? (
        <View style={styles.center}>
          <ErrorText>{errorMessage(error)}</ErrorText>
          <Button title="Try again" variant="secondary" onPress={() => refetch()} />
        </View>
      ) : activity.length === 0 ? (
        <ThemedView type="backgroundElement" style={styles.empty}>
          <ThemedText type="smallBold">Nothing here yet</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Expenses and payments added in your groups will show up here.
          </ThemedText>
        </ThemedView>
      ) : (
        activity.map((item) => <ActivityRow key={`${item.type}-${item.id}`} item={item} myId={user?.id ?? ''} />)
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  bold: { fontWeight: 700 },
  center: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.five },
  empty: { gap: Spacing.two, padding: Spacing.four, borderRadius: Spacing.four },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three, padding: Spacing.three, borderRadius: Spacing.three },
  text: { flex: 1, gap: Spacing.half },
  pressed: { opacity: 0.7 },
});
