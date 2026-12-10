import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ErrorText } from '@/components/error-text';
import { Screen } from '@/components/screen';
import { SplitRow } from '@/components/split-row';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/context/session';
import { errorMessage } from '@/lib/error-message';
import { useAddExpense, useGroup } from '@/lib/groups';
import { equalShareRange, formatINR, parseRupees } from '@/lib/money';
import { evaluateSplit, SPLIT_OPTIONS, type SplitType } from '@/lib/split';

const UNITS = {
  exact: { unit: '₹', unitBefore: true, placeholder: '0.00', keyboardType: 'decimal-pad' },
  percent: { unit: '%', unitBefore: false, placeholder: '0', keyboardType: 'decimal-pad' },
  shares: { unit: 'shares', unitBefore: false, placeholder: '0', keyboardType: 'number-pad' },
} as const;

export default function AddExpenseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useSession();
  const { data: group, isPending, error: loadError } = useGroup(id);
  const addExpense = useAddExpense(id);

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState<string>(user?.id ?? '');
  const [splitType, setSplitType] = useState<SplitType>('equal');
  // null = "everyone in the group", until the user changes it
  const [picked, setPicked] = useState<string[] | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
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

  const members = group.members;
  const nameOf = (memberId: string, name: string) => (memberId === user?.id ? 'You' : name);
  const participants = picked ?? members.map((m) => m.id);
  const amountPaise = parseRupees(amount);
  const split = evaluateSplit({ type: splitType, participants, values }, amountPaise, members);

  function toggle(memberId: string) {
    setPicked(participants.includes(memberId) ? participants.filter((p) => p !== memberId) : [...participants, memberId]);
  }

  function chooseSplitType(type: SplitType) {
    if (type === splitType) return;
    setSplitType(type);
    setError(null);
    // Each type starts fresh; shares start at 1 each, so "equal" is the default.
    setValues(type === 'shares' ? Object.fromEntries(members.map((m) => [m.id, '1'])) : {});
  }

  async function onSubmit() {
    if (!description.trim()) return setError('Add a description.');
    if (!amountPaise) return setError('Enter a valid amount, for example 250 or 99.50.');
    if (!split.payload) return setError(split.error ?? 'Check how the expense is split.');

    setError(null);
    try {
      await addExpense.mutateAsync({ description: description.trim(), amountPaise, paidBy, ...split.payload });
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  let equalPreview: string | null = null;
  if (splitType === 'equal' && amountPaise && participants.length > 0) {
    const { low, high } = equalShareRange(amountPaise, participants.length);
    equalPreview = low === high ? `${formatINR(low)} each` : `${formatINR(low)} – ${formatINR(high)} each (the extra paise are shared out)`;
  }

  return (
    <Screen>
      <TextField label="Description" placeholder="Dinner" value={description} onChangeText={setDescription} maxLength={100} returnKeyType="next" />
      <TextField label="Amount (₹)" placeholder="0.00" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />

      <ThemedText type="smallBold">Paid by</ThemedText>
      <View style={styles.chips}>
        {members.map((m) => (
          <Chip key={m.id} label={nameOf(m.id, m.name)} selected={paidBy === m.id} onPress={() => setPaidBy(m.id)} />
        ))}
      </View>

      <ThemedText type="smallBold">Split</ThemedText>
      <View style={styles.chips}>
        {SPLIT_OPTIONS.map((o) => (
          <Chip key={o.type} label={o.label} selected={splitType === o.type} onPress={() => chooseSplitType(o.type)} />
        ))}
      </View>

      {splitType === 'equal' ? (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            Split equally between
          </ThemedText>
          <View style={styles.chips}>
            {members.map((m) => (
              <Chip key={m.id} label={nameOf(m.id, m.name)} selected={participants.includes(m.id)} onPress={() => toggle(m.id)} />
            ))}
          </View>
          {equalPreview && (
            <ThemedText type="small" themeColor="textSecondary">
              {equalPreview}
            </ThemedText>
          )}
        </>
      ) : (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            {splitType === 'exact'
              ? 'Enter what each person owes. Leave blank if they are not part of it.'
              : splitType === 'percent'
                ? 'Enter each person’s percentage. They must add up to 100.'
                : 'Give each person a number of shares. 2 shares pays twice as much as 1. Leave blank to leave someone out.'}
          </ThemedText>
          {members.map((m) => (
            <SplitRow
              key={m.id}
              name={nameOf(m.id, m.name)}
              {...UNITS[splitType]}
              value={values[m.id] ?? ''}
              onChangeText={(text) => setValues((v) => ({ ...v, [m.id]: text }))}
              owes={split.owed?.has(m.id) ? formatINR(split.owed.get(m.id)!) : undefined}
            />
          ))}
          {split.summary && (
            <ThemedText type="smallBold" themeColor="textSecondary">
              {split.summary}
            </ThemedText>
          )}
        </>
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
