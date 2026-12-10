import { Link, router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, RefreshControl, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ErrorText } from '@/components/error-text';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/context/session';
import { confirm } from '@/lib/confirm';
import { errorMessage } from '@/lib/error-message';
import { useBalances, useDeleteExpense, useExpenses, useGroup, type Balances, type Expense } from '@/lib/groups';
import { formatINR } from '@/lib/money';

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

function BalanceCard({ data, myId }: { data: Balances; myId: string }) {
  const mine = data.balances.find((b) => b.user.id === myId)?.netPaise ?? 0;
  const who = (u: { id: string; name: string }, you: string) => (u.id === myId ? you : u.name);

  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <ThemedText type="smallBold">
        {mine > 0 ? `You are owed ${formatINR(mine)}` : mine < 0 ? `You owe ${formatINR(-mine)}` : "You're all settled up"}
      </ThemedText>
      {data.debts.map((d) => (
        <ThemedText key={`${d.from.id}-${d.to.id}`} type="small" themeColor="textSecondary">
          {who(d.from, 'You')} {d.from.id === myId ? 'owe' : 'owes'} {who(d.to, 'you')} {formatINR(d.amountPaise)}
        </ThemedText>
      ))}
    </ThemedView>
  );
}

function myShareLine(expense: Expense, myId: string) {
  const share = expense.splits.find((s) => s.user.id === myId)?.owedPaise ?? 0;
  if (expense.paidBy.id === myId) {
    const lent = expense.amountPaise - share;
    return lent > 0 ? `you lent ${formatINR(lent)}` : 'you paid for yourself';
  }
  return share > 0 ? `you owe ${formatINR(share)}` : 'not involved';
}

function ExpenseRow({ expense, myId, canDelete, onDelete }: {
  expense: Expense;
  myId: string;
  canDelete: boolean;
  onDelete: () => void;
}) {
  const payer = expense.paidBy.id === myId ? 'You' : expense.paidBy.name;

  return (
    <ThemedView type="backgroundElement" style={styles.expenseRow}>
      <View style={styles.expenseText}>
        <ThemedText type="default" numberOfLines={1}>
          {expense.description}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
          {payer} paid {formatINR(expense.amountPaise)} · {shortDate(expense.date)}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {myShareLine(expense, myId)}
        </ThemedText>
      </View>
      {canDelete && <Button title="Delete" variant="secondary" onPress={onDelete} style={styles.smallButton} />}
    </ThemedView>
  );
}

export default function GroupOverviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useSession();
  const group = useGroup(id);
  const expenses = useExpenses(id);
  const balances = useBalances(id);
  const deleteExpense = useDeleteExpense(id);

  const [refreshing, setRefreshing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (group.isPending) {
    return (
      <Screen>
        <ActivityIndicator style={styles.center} />
      </Screen>
    );
  }

  if (!group.data) {
    return (
      <Screen>
        <ErrorText>{errorMessage(group.error)}</ErrorText>
        <Button title="Back to groups" variant="secondary" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  const myId = user?.id ?? '';
  const isOwner = group.data.createdBy === myId;

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([group.refetch(), expenses.refetch(), balances.refetch()]);
    setRefreshing(false);
  }

  async function onDelete(expense: Expense) {
    if (!(await confirm('Delete expense', `Delete "${expense.description}"? Everyone's balances will update.`, 'Delete'))) return;
    setActionError(null);
    try {
      await deleteExpense.mutateAsync(expense.id);
    } catch (e) {
      setActionError(errorMessage(e));
    }
  }

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      <Stack.Screen options={{ title: group.data.name }} />

      {balances.data && <BalanceCard data={balances.data} myId={myId} />}
      {balances.error && !balances.data && <ErrorText>{errorMessage(balances.error)}</ErrorText>}

      <View style={styles.actions}>
        <Link href={{ pathname: '/group/[id]/add-expense', params: { id } }} asChild>
          <Button title="Add expense" style={styles.flex} />
        </Link>
        <Link href={{ pathname: '/group/[id]/members', params: { id } }} asChild>
          <Button title={`Members · ${group.data.members.length}`} variant="secondary" style={styles.flex} />
        </Link>
      </View>

      <ErrorText>{actionError}</ErrorText>

      <ThemedText type="smallBold">Expenses</ThemedText>
      {expenses.isPending ? (
        <ActivityIndicator style={styles.center} />
      ) : expenses.error && !expenses.data ? (
        <ErrorText>{errorMessage(expenses.error)}</ErrorText>
      ) : expenses.data.length === 0 ? (
        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="small" themeColor="textSecondary">
            No expenses yet. Add the first one to start splitting.
          </ThemedText>
        </ThemedView>
      ) : (
        expenses.data.map((expense) => (
          <ExpenseRow
            key={expense.id}
            expense={expense}
            myId={myId}
            canDelete={isOwner || expense.createdBy === myId}
            onDelete={() => onDelete(expense)}
          />
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { paddingVertical: Spacing.five },
  card: { gap: Spacing.one, padding: Spacing.three, borderRadius: Spacing.three },
  actions: { flexDirection: 'row', gap: Spacing.two },
  expenseRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: Spacing.three },
  expenseText: { flex: 1, gap: Spacing.half },
  smallButton: { minHeight: 36, paddingHorizontal: Spacing.three },
});
