import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { ErrorText } from '@/components/error-text';
import { ExpenseForm } from '@/components/expense-form';
import { Screen } from '@/components/screen';
import { Spacing } from '@/constants/theme';
import { useSession } from '@/context/session';
import { errorMessage } from '@/lib/error-message';
import { useAddExpense, useGroup } from '@/lib/groups';

export default function AddExpenseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useSession();
  const { data: group, isPending, error } = useGroup(id);
  const addExpense = useAddExpense(id);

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
      </Screen>
    );
  }

  return (
    <Screen>
      <ExpenseForm
        people={group.members}
        myId={user?.id ?? ''}
        submitLabel="Save expense"
        submitting={addExpense.isPending}
        onSubmit={async (expense) => {
          await addExpense.mutateAsync(expense);
          router.back();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { paddingVertical: Spacing.five },
});
