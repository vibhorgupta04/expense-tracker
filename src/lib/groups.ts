import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { User } from '@/context/session';
import { api } from '@/lib/api';
import { invalidateSummaries } from '@/lib/friends';
import type { SplitPayload, SplitType } from '@/lib/split';

export type Group = {
  id: string;
  name: string;
  createdBy: string;
  members: User[];
  createdAt: string;
};

export type LiteUser = { id: string; name: string };

export type Expense = {
  id: string;
  description: string;
  amountPaise: number;
  splitType: SplitType;
  paidBy: LiteUser;
  /** `value` is the percentage or shares entered, for percent and shares splits. */
  splits: { user: LiteUser; owedPaise: number; value?: number }[];
  date: string;
  createdBy: string;
};

export type Balances = {
  /** Positive = is owed money, negative = owes money. */
  balances: { user: LiteUser; netPaise: number }[];
  /** A short list of payments that would settle everyone. */
  debts: { from: LiteUser; to: LiteUser; amountPaise: number }[];
};

export type Settlement = {
  id: string;
  /** `from` paid `to`, outside the app (cash, UPI...). */
  from: LiteUser;
  to: LiteUser;
  amountPaise: number;
  date: string;
  createdBy: string;
};

export type NewSettlement = { from: string; to: string; amountPaise: number };

export type NewExpense = { description: string; amountPaise: number; paidBy: string } & SplitPayload;

export const groupKeys = {
  all: ['groups'] as const,
  detail: (id: string) => ['groups', id] as const,
  expenses: (id: string) => ['groups', id, 'expenses'] as const,
  balances: (id: string) => ['groups', id, 'balances'] as const,
  settlements: (id: string) => ['groups', id, 'settlements'] as const,
};

export function useGroups() {
  return useQuery({
    queryKey: groupKeys.all,
    queryFn: async () => (await api<{ groups: Group[] }>('/groups')).groups,
  });
}

export function useGroup(id: string) {
  return useQuery({
    queryKey: groupKeys.detail(id),
    queryFn: async () => (await api<{ group: Group }>(`/groups/${id}`)).group,
  });
}

export function useCreateGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { name: string; members: string[] }) =>
      (await api<{ group: Group }>('/groups', { method: 'POST', body: input })).group,
    onSuccess: (group) => {
      queryClient.setQueryData(groupKeys.detail(group.id), group);
      return Promise.all([queryClient.invalidateQueries({ queryKey: groupKeys.all, exact: true }), invalidateSummaries(queryClient)]);
    },
  });
}

export function useAddMember(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (identifier: string) =>
      (await api<{ group: Group }>(`/groups/${groupId}/members`, { method: 'POST', body: { identifier } })).group,
    onSuccess: (group) => {
      queryClient.setQueryData(groupKeys.detail(groupId), group);
      return Promise.all([queryClient.invalidateQueries({ queryKey: groupKeys.all, exact: true }), invalidateSummaries(queryClient)]);
    },
  });
}

/** Creator removing a member, or a member leaving (pass their own id). */
export function useRemoveMember(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => api(`/groups/${groupId}/members/${userId}`, { method: 'DELETE' }),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: groupKeys.all }), invalidateSummaries(queryClient)]),
  });
}

export function useDeleteGroup(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api(`/groups/${groupId}`, { method: 'DELETE' }),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: groupKeys.all }), invalidateSummaries(queryClient)]),
  });
}

export function useExpenses(groupId: string) {
  return useQuery({
    queryKey: groupKeys.expenses(groupId),
    queryFn: async () => (await api<{ expenses: Expense[] }>(`/groups/${groupId}/expenses`)).expenses,
  });
}

export function useBalances(groupId: string) {
  return useQuery({
    queryKey: groupKeys.balances(groupId),
    queryFn: () => api<Balances>(`/groups/${groupId}/balances`),
  });
}

// Adding or deleting an expense changes the list and the balances, so refresh everything for the group.
export function useAddExpense(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: NewExpense) =>
      (await api<{ expense: Expense }>(`/groups/${groupId}/expenses`, { method: 'POST', body: input })).expense,
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: groupKeys.detail(groupId) }), invalidateSummaries(queryClient)]),
  });
}

/** One expense. Starts from the group's expense list if it's already loaded. */
export function useExpense(groupId: string, expenseId: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: [...groupKeys.expenses(groupId), expenseId],
    queryFn: async () => (await api<{ expense: Expense }>(`/groups/${groupId}/expenses/${expenseId}`)).expense,
    initialData: () => queryClient.getQueryData<Expense[]>(groupKeys.expenses(groupId))?.find((e) => e.id === expenseId),
    initialDataUpdatedAt: () => queryClient.getQueryState(groupKeys.expenses(groupId))?.dataUpdatedAt,
  });
}

export function useUpdateExpense(groupId: string, expenseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: NewExpense) =>
      (await api<{ expense: Expense }>(`/groups/${groupId}/expenses/${expenseId}`, { method: 'PUT', body: input })).expense,
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: groupKeys.detail(groupId) }), invalidateSummaries(queryClient)]),
  });
}

export function useDeleteExpense(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (expenseId: string) => api(`/groups/${groupId}/expenses/${expenseId}`, { method: 'DELETE' }),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: groupKeys.detail(groupId) }), invalidateSummaries(queryClient)]),
  });
}

export function useSettlements(groupId: string) {
  return useQuery({
    queryKey: groupKeys.settlements(groupId),
    queryFn: async () => (await api<{ settlements: Settlement[] }>(`/groups/${groupId}/settlements`)).settlements,
  });
}

export function useRecordSettlement(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: NewSettlement) =>
      (await api<{ settlement: Settlement }>(`/groups/${groupId}/settlements`, { method: 'POST', body: input })).settlement,
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: groupKeys.detail(groupId) }), invalidateSummaries(queryClient)]),
  });
}

export function useDeleteSettlement(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settlementId: string) => api(`/groups/${groupId}/settlements/${settlementId}`, { method: 'DELETE' }),
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: groupKeys.detail(groupId) }), invalidateSummaries(queryClient)]),
  });
}
