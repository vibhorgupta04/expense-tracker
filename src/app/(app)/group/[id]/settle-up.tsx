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
import { useGroup, useRecordSettlement } from '@/lib/groups';
import { formatINR, paiseToInput, parseRupees } from '@/lib/money';

export default function SettleUpScreen() {
  // `from`, `to` and `amountPaise` are set when you tap "Settle" on a specific debt.
  const params = useLocalSearchParams<{ id: string; from?: string; to?: string; amountPaise?: string }>();
  const { id } = params;
  const { user } = useSession();
  const { data: group, isPending, error: loadError } = useGroup(id);
  const record = useRecordSettlement(id);

  const [from, setFrom] = useState<string | null>(params.from ?? null);
  const [to, setTo] = useState<string | null>(params.to ?? null);
  const [amount, setAmount] = useState(params.amountPaise ? paiseToInput(Number(params.amountPaise)) : '');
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

  const myId = user?.id ?? '';
  const label = (memberId: string, name: string) => (memberId === myId ? 'You' : name);

  // Default: you paid someone else in the group.
  const payer = from ?? myId;
  const receiver = to ?? group.members.find((m) => m.id !== payer)?.id ?? null;
  const amountPaise = parseRupees(amount);

  async function onSubmit() {
    if (!receiver) return setError('Pick who received the money.');
    if (payer === receiver) return setError('Pick two different people.');
    if (!amountPaise) return setError('Enter a valid amount, for example 250 or 99.50.');

    setError(null);
    try {
      await record.mutateAsync({ from: payer, to: receiver, amountPaise });
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <Screen>
      <ThemedText type="small" themeColor="textSecondary">
        Record a payment made outside the app, like cash or UPI. It lowers the balance between the two people.
      </ThemedText>

      <ThemedText type="smallBold">Who paid</ThemedText>
      <View style={styles.chips}>
        {group.members.map((m) => (
          <Chip key={m.id} label={label(m.id, m.name)} selected={payer === m.id} onPress={() => setFrom(m.id)} />
        ))}
      </View>

      <ThemedText type="smallBold">Paid to</ThemedText>
      <View style={styles.chips}>
        {group.members.map((m) => (
          <Chip key={m.id} label={label(m.id, m.name)} selected={receiver === m.id} onPress={() => setTo(m.id)} />
        ))}
      </View>

      <TextField label="Amount (₹)" placeholder="0.00" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      {amountPaise && receiver && payer !== receiver && (
        <ThemedText type="small" themeColor="textSecondary">
          {label(payer, group.members.find((m) => m.id === payer)?.name ?? '')} paid{' '}
          {label(receiver, group.members.find((m) => m.id === receiver)?.name ?? '')} {formatINR(amountPaise)}
        </ThemedText>
      )}

      <ErrorText>{error}</ErrorText>
      <Button title="Record payment" onPress={onSubmit} loading={record.isPending} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { paddingVertical: Spacing.five },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
