import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useSession, type User } from '@/context/session';
import { confirm } from '@/lib/confirm';
import { errorMessage } from '@/lib/error-message';
import { useAddMember, useDeleteGroup, useGroup, useRemoveMember } from '@/lib/groups';

function MemberRow({ member, isMe, isOwner, canRemove, onRemove }: {
  member: User;
  isMe: boolean;
  isOwner: boolean;
  canRemove: boolean;
  onRemove: () => void;
}) {
  return (
    <ThemedView type="backgroundElement" style={styles.memberRow}>
      <Avatar name={member.name} />
      <View style={styles.memberText}>
        <ThemedText type="default" numberOfLines={1}>
          {member.name}
          {isMe ? ' (you)' : ''}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {isOwner ? 'Owner · ' : ''}
          {member.email}
        </ThemedText>
      </View>
      {canRemove && <Button title="Remove" variant="secondary" onPress={onRemove} style={styles.smallButton} />}
    </ThemedView>
  );
}

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useSession();
  const { data: group, isPending, error } = useGroup(id);
  const addMember = useAddMember(id);
  const removeMember = useRemoveMember(id);
  const deleteGroup = useDeleteGroup(id);

  const [identifier, setIdentifier] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  if (isPending) {
    return (
      <Screen>
        <ActivityIndicator style={styles.center} />
      </Screen>
    );
  }

  if (!group) {
    return (
      <Screen>
        <ErrorText>{errorMessage(error)}</ErrorText>
        <Button title="Back to groups" variant="secondary" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const groupName = group.name;
  const isOwner = group.createdBy === user?.id;

  async function onAdd() {
    if (!identifier.trim()) return;
    setFormError(null);
    try {
      await addMember.mutateAsync(identifier.trim());
      setIdentifier('');
    } catch (e) {
      setFormError(errorMessage(e));
    }
  }

  async function onRemove(member: User) {
    if (!(await confirm('Remove member', `Remove ${member.name} from ${groupName}?`, 'Remove'))) return;
    setFormError(null);
    try {
      await removeMember.mutateAsync(member.id);
    } catch (e) {
      setFormError(errorMessage(e));
    }
  }

  async function onLeave() {
    if (!(await confirm('Leave group', `Leave ${groupName}?`, 'Leave'))) return;
    setFormError(null);
    try {
      await removeMember.mutateAsync(user!.id);
      router.replace('/');
    } catch (e) {
      setFormError(errorMessage(e));
    }
  }

  async function onDelete() {
    if (!(await confirm('Delete group', `Delete ${groupName} for everyone? This can't be undone.`, 'Delete'))) return;
    setFormError(null);
    try {
      await deleteGroup.mutateAsync();
      router.replace('/');
    } catch (e) {
      setFormError(errorMessage(e));
    }
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: group.name }} />

      <ThemedText type="smallBold">Members · {group.members.length}</ThemedText>
      {group.members.map((member) => (
        <MemberRow
          key={member.id}
          member={member}
          isMe={member.id === user?.id}
          isOwner={member.id === group.createdBy}
          canRemove={isOwner && member.id !== user?.id}
          onRemove={() => onRemove(member)}
        />
      ))}

      <TextField
        label="Add a member"
        placeholder="Email or mobile number"
        value={identifier}
        onChangeText={setIdentifier}
        autoCapitalize="none"
        autoCorrect={false}
        onSubmitEditing={onAdd}
      />
      <Button title="Add" onPress={onAdd} loading={addMember.isPending} disabled={!identifier.trim()} />

      <ErrorText>{formError}</ErrorText>

      <View style={styles.danger}>
        <Button title="Leave group" variant="secondary" onPress={onLeave} loading={removeMember.isPending} />
        {isOwner && <Button title="Delete group" variant="secondary" onPress={onDelete} loading={deleteGroup.isPending} />}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { paddingVertical: Spacing.five },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Spacing.three },
  memberText: { flex: 1, gap: Spacing.half },
  smallButton: { minHeight: 36, paddingHorizontal: Spacing.three },
  danger: { gap: Spacing.two, marginTop: Spacing.three },
});
