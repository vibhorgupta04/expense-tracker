import { useQuery, type QueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import type { LiteUser } from '@/lib/groups';

export type FriendGroupBalance = { group: { id: string; name: string }; netPaise: number };

export type Friend = {
  user: LiteUser & { avatar: string | null };
  /** Positive = they owe you, negative = you owe them. */
  netPaise: number;
  /** Only groups with an open balance, biggest first. */
  groups: FriendGroupBalance[];
};

type GroupRef = { id: string; name: string };

export type ActivityItem =
  | {
      type: 'expense';
      id: string;
      group: GroupRef;
      createdAt: string;
      /** Who added it. */
      actor: LiteUser;
      description: string;
      amountPaise: number;
      paidBy: LiteUser;
      /** Positive = you get back, negative = you owe. */
      myPaise: number;
      involved: boolean;
    }
  | {
      type: 'settlement';
      id: string;
      group: GroupRef;
      createdAt: string;
      actor: LiteUser;
      /** `from` paid `to`. */
      from: LiteUser;
      to: LiteUser;
      amountPaise: number;
    };

export const friendKeys = { all: ['friends'] as const };
export const activityKeys = { all: ['activity'] as const };

/** Friends and activity summarise every group, so any change to a group makes them stale. */
export function invalidateSummaries(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: friendKeys.all }),
    queryClient.invalidateQueries({ queryKey: activityKeys.all }),
  ]);
}

export function useFriends() {
  return useQuery({
    queryKey: friendKeys.all,
    queryFn: async () => (await api<{ friends: Friend[] }>('/friends')).friends,
  });
}

export function useActivity() {
  return useQuery({
    queryKey: activityKeys.all,
    queryFn: async () => (await api<{ activity: ActivityItem[] }>('/activity')).activity,
  });
}
