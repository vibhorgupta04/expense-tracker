import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { errorMessage } from '@/lib/error-message';
import { useCreateGroup } from '@/lib/groups';

export default function NewGroupScreen() {
  const createGroup = useCreateGroup();
  const [name, setName] = useState('');
  const [members, setMembers] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function onSubmit() {
    if (!name.trim()) {
      setError('Give the group a name.');
      return;
    }
    setError(null);
    try {
      const group = await createGroup.mutateAsync({
        name: name.trim(),
        members: members
          .split(/[,\n]/)
          .map((m) => m.trim())
          .filter(Boolean),
      });
      router.replace({ pathname: '/group/[id]', params: { id: group.id } });
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <Screen>
      <TextField label="Group name" placeholder="Goa trip" value={name} onChangeText={setName} maxLength={60} returnKeyType="next" />
      <TextField
        label="Add people (optional)"
        placeholder="Email or mobile, separated by commas"
        value={members}
        onChangeText={setMembers}
        autoCapitalize="none"
        autoCorrect={false}
        onSubmitEditing={onSubmit}
      />
      <ThemedText type="small" themeColor="textSecondary">
        People need an account to be added. You can add more later.
      </ThemedText>

      <ErrorText>{error}</ErrorText>
      <Button title="Create group" onPress={onSubmit} loading={createGroup.isPending} />
    </Screen>
  );
}
