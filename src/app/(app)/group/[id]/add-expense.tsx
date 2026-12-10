import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ErrorText } from '@/components/error-text';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/context/session';
import { errorMessage } from '@/lib/error-message';
import { useAddExpense, useGroup } from '@/lib/groups';
import { equalShareRange, formatINR, parseRupees } from '@/lib/money';

export default function AddExpenseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useSession();
  const { data: group, isPending, error: loadError } = useGroup(id);
  const addExpense = useAddExpense(id);

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState<string>(user?.id ?? '');
  // null = "everyone in the group", until the user changes it
  const [picked, setPicked] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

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
        <ErrorText>{errorMessage(loadError)}</ErrorText>
      </Screen>
    );
  }

  const participants = picked ?? group.members.map((m) => m.id);
  const amountPaise = parseRupees(amount);

  function toggle(memberId: string) {
    setPicked(participants.includes(memberId) ? participants.filter((p) => p !== memberId) : [...participants, memberId]);
  }

  let preview: string | null = null;
  if (amountPaise && participants.length > 0) {
    const { low, high } = equalShareRange(amountPaise, participants.length);
    preview = low === high ? `${formatINR(low)} each` : `${formatINR(low)} – ${formatINR(high)} each (the extra paise are shared out)`;
  }

  async function onSubmit() {
    if (!description.trim()) return setError('Add a description.');
    if (!amountPaise) return setError('Enter a valid amount, for example 250 or 99.50.');
    if (participants.length === 0) return setError('Pick at least one person to split with.');

    setError(null);
    try {
      await addExpense.mutateAsync({ description: description.trim(), amountPaise, paidBy, participants });
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <Screen>
      <TextField label="Description" placeholder="Dinner" value={description} onChangeText={setDescription} maxLength={100} returnKeyType="next" />
      <TextField label="Amount (₹)" placeholder="0.00" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />

      <ThemedText type="smallBold">Paid by</ThemedText>
      <View style={styles.chips}>
        {group.members.map((m) => (
          <Chip key={m.id} label={m.id === user?.id ? 'You' : m.name} selected={paidBy === m.id} onPress={() => setPaidBy(m.id)} />
        ))}
      </View>

      <ThemedText type="smallBold">Split equally between</ThemedText>
      <View style={styles.chips}>
        {group.members.map((m) => (
          <Chip key={m.id} label={m.id === user?.id ? 'You' : m.name} selected={participants.includes(m.id)} onPress={() => toggle(m.id)} />
        ))}
      </View>
      {preview && (
        <ThemedText type="small" themeColor="textSecondary">
          {preview}
        </ThemedText>
      )}

      <ErrorText>{error}</ErrorText>
      <Button title="Save expense" onPress={onSubmit} loading={addExpense.isPending} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { paddingVertical: Spacing.five },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
