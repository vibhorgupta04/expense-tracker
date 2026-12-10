import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { User } from '@/context/session';
import { api } from '@/lib/api';

export type Group = {
  id: string;
  name: string;
  createdBy: string;
  members: User[];
  createdAt: string;
};

export const groupKeys = {
  all: ['groups'] as const,
  detail: (id: string) => ['groups', id] as const,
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
      return queryClient.invalidateQueries({ queryKey: groupKeys.all, exact: true });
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
      return queryClient.invalidateQueries({ queryKey: groupKeys.all, exact: true });
    },
  });
}

/** Creator removing a member, or a member leaving (pass their own id). */
export function useRemoveMember(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => api(`/groups/${groupId}/members/${userId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: groupKeys.all }),
  });
}

export function useDeleteGroup(groupId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api(`/groups/${groupId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: groupKeys.all }),
  });
}
