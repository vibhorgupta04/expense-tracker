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
import { useFriends, type Friend, type FriendGroupBalance } from '@/lib/friends';
import { formatINR } from '@/lib/money';

const firstName = (name: string) => name.split(' ')[0];

function Summary({ friends }: { friends: Friend[] }) {
  const total = friends.reduce((sum, f) => sum + f.netPaise, 0);

  if (total === 0) {
    return (
      <ThemedText type="default" themeColor="textSecondary">
        {friends.some((f) => f.netPaise !== 0) ? 'Overall, you are even' : "You're all settled up"}
      </ThemedText>
    );
  }
  return (
    <ThemedText type="default">
      Overall, {total > 0 ? 'you are owed ' : 'you owe '}
      <ThemedText type="default" themeColor={total > 0 ? 'owed' : 'owe'} style={styles.bold}>
        {formatINR(Math.abs(total))}
      </ThemedText>
    </ThemedText>
  );
}

function GroupLine({ friend, line }: { friend: Friend; line: FriendGroupBalance }) {
  const name = firstName(friend.user.name);
  const theyOwe = line.netPaise > 0;

  return (
    <Link href={{ pathname: '/group/[id]', params: { id: line.group.id } }} asChild>
      <Pressable accessibilityRole="link" style={({ pressed }) => [styles.groupLine, pressed && styles.pressed]}>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {theyOwe ? `${name} owes you ` : `You owe ${name} `}
          <ThemedText type="small" themeColor={theyOwe ? 'owed' : 'owe'}>
            {formatINR(Math.abs(line.netPaise))}
          </ThemedText>
          {` in “${line.group.name}”`}
        </ThemedText>
      </Pressable>
    </Link>
  );
}

function FriendRow({ friend }: { friend: Friend }) {
  const { netPaise, groups } = friend;
  const theyOwe = netPaise > 0;

  const header = (
    <View style={styles.friendHeader}>
      <Avatar name={friend.user.name} size={44} />
      <ThemedText type="default" numberOfLines={1} style={styles.flex}>
        {friend.user.name}
      </ThemedText>
      <View style={styles.amount}>
        {netPaise === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            settled up
          </ThemedText>
        ) : (
          <>
            <ThemedText type="small" themeColor={theyOwe ? 'owed' : 'owe'}>
              {theyOwe ? 'owes you' : 'you owe'}
            </ThemedText>
            <ThemedText type="default" themeColor={theyOwe ? 'owed' : 'owe'} style={styles.bold}>
              {formatINR(Math.abs(netPaise))}
            </ThemedText>
          </>
        )}
      </View>
    </View>
  );

  return (
    <ThemedView type="backgroundElement" style={styles.friend}>
      {/* With one group, the whole row opens it; with several, each group line does. */}
      {groups.length === 1 ? (
        <Link href={{ pathname: '/group/[id]', params: { id: groups[0].group.id } }} asChild>
          <Pressable
            accessibilityRole="button"
            accessibilityHint={`Opens ${groups[0].group.name}`}
            style={({ pressed }) => pressed && styles.pressed}>
            {header}
          </Pressable>
        </Link>
      ) : (
        header
      )}
      {groups.length > 1 && (
        <View style={styles.groupLines}>
          {groups.map((line) => (
            <GroupLine key={line.group.id} friend={friend} line={line} />
          ))}
        </View>
      )}
    </ThemedView>
  );
}

export default function FriendsScreen() {
  const { data: friends, isPending, error, refetch } = useFriends();
  const [refreshing, setRefreshing] = useState(false);
  const [showSettled, setShowSettled] = useState(false);

  async function onRefresh() {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }

  const open = friends?.filter((f) => f.netPaise !== 0 || f.groups.length > 0) ?? [];
  const settled = friends?.filter((f) => f.netPaise === 0 && f.groups.length === 0) ?? [];

  return (
    <Screen tabbed refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <ThemedText type="subtitle">Friends</ThemedText>

      {isPending ? (
        <ActivityIndicator style={styles.center} />
      ) : error && !friends ? (
        <View style={styles.center}>
          <ErrorText>{errorMessage(error)}</ErrorText>
          <Button title="Try again" variant="secondary" onPress={() => refetch()} />
        </View>
      ) : friends.length === 0 ? (
        <ThemedView type="backgroundElement" style={styles.empty}>
          <ThemedText type="smallBold">No friends yet</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Everyone you share a group with shows up here, with what you owe each other.
          </ThemedText>
          <Link href="/group/new" asChild>
            <Button title="Create a group" />
          </Link>
        </ThemedView>
      ) : (
        <>
          <Summary friends={friends} />

          {open.map((friend) => (
            <FriendRow key={friend.user.id} friend={friend} />
          ))}

          {settled.length > 0 &&
            (showSettled ? (
              settled.map((friend) => <FriendRow key={friend.user.id} friend={friend} />)
            ) : (
              <View style={styles.settled}>
                {open.length > 0 && (
                  <ThemedText type="small" themeColor="textSecondary">
                    Hiding friends you’re settled up with
                  </ThemedText>
                )}
                <Button
                  title={`Show ${settled.length} settled-up friend${settled.length === 1 ? '' : 's'}`}
                  variant="secondary"
                  onPress={() => setShowSettled(true)}
                />
              </View>
            ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: 700 },
  center: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.five },
  empty: { gap: Spacing.two, padding: Spacing.four, borderRadius: Spacing.four },
  friend: { gap: Spacing.two, padding: Spacing.three, borderRadius: Spacing.three },
  friendHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  amount: { alignItems: 'flex-end' },
  groupLines: { gap: Spacing.one, marginLeft: 44 + Spacing.three },
  groupLine: { paddingVertical: Spacing.half },
  settled: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.three },
  pressed: { opacity: 0.7 },
});
