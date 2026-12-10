import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { ExpenseForm, type ExpenseFormInitial } from '@/components/expense-form';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/context/session';
import { confirm } from '@/lib/confirm';
import { errorMessage } from '@/lib/error-message';
import { useDeleteExpense, useExpense, useGroup, useUpdateExpense, type Expense } from '@/lib/groups';
import { paiseToInput } from '@/lib/money';
import { draftFromSplits } from '@/lib/split';

const toInitial = (expense: Expense): ExpenseFormInitial => ({
  description: expense.description,
  amount: paiseToInput(expense.amountPaise),
  paidBy: expense.paidBy.id,
  split: draftFromSplits(expense.splitType, expense.splits),
});

export default function EditExpenseScreen() {
  const { id, expenseId } = useLocalSearchParams<{ id: string; expenseId: string }>();
  const { user } = useSession();
  const group = useGroup(id);
  const expense = useExpense(id, expenseId);
  const updateExpense = useUpdateExpense(id, expenseId);
  const deleteExpense = useDeleteExpense(id);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (group.isPending || expense.isPending) {
    return (
      <Screen>
        <ActivityIndicator style={styles.center} />
      </Screen>
    );
  }

  if (!group.data || !expense.data) {
    return (
      <Screen>
        <ErrorText>{errorMessage(group.error ?? expense.error)}</ErrorText>
      </Screen>
    );
  }

  const myId = user?.id ?? '';
  const data = expense.data;
  const canModify = data.createdBy === myId || group.data.createdBy === myId;

  if (!canModify) {
    return (
      <Screen>
        <ThemedText type="small" themeColor="textSecondary">
          Only the person who added this expense or the group owner can change it.
        </ThemedText>
      </Screen>
    );
  }

  // People who have left the group can stay on an expense they were already part of.
  const people: { id: string; name: string }[] = group.data.members.map((m) => ({ id: m.id, name: m.name }));
  for (const u of [data.paidBy, ...data.splits.map((s) => s.user)]) {
    if (!people.some((p) => p.id === u.id)) people.push({ id: u.id, name: `${u.name} (left)` });
  }

  async function onDelete() {
    if (!(await confirm('Delete expense', `Delete "${data.description}"? Everyone's balances will update.`, 'Delete'))) return;
    setDeleteError(null);
    try {
      await deleteExpense.mutateAsync(data.id);
      router.back();
    } catch (e) {
      setDeleteError(errorMessage(e));
    }
  }

  return (
    <Screen>
      <ExpenseForm
        people={people}
        myId={myId}
        initial={toInitial(data)}
        submitLabel="Save changes"
        submitting={updateExpense.isPending}
        onSubmit={async (input) => {
          await updateExpense.mutateAsync(input);
          router.back();
        }}
      />
      <ErrorText>{deleteError}</ErrorText>
      <Button title="Delete expense" variant="secondary" onPress={onDelete} loading={deleteExpense.isPending} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { paddingVertical: Spacing.five },
});
