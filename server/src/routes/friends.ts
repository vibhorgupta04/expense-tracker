import { Router } from "express";
import { Expense } from "../models/Expense.js";
import { Group } from "../models/Group.js";
import { Settlement } from "../models/Settlement.js";
import { User } from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { pairwiseBalances } from "../utils/money.js";

// Friends are the people you share a group with, plus anyone you still have a balance with after they left.
export const friendsRouter = Router();
friendsRouter.use(requireAuth);

type FriendGroup = { group: { id: string; name: string }; netPaise: number };

friendsRouter.get("/", async (req, res) => {
  const me = req.userId!;
  const groups = await Group.find({ members: me }).select("name members").lean();
  const groupIds = groups.map((g) => g._id);

  const [expenses, settlements] = await Promise.all([
    Expense.find({ groupId: { $in: groupIds }, $or: [{ paidBy: me }, { "splits.user": me }] })
      .select("groupId paidBy amountPaise splits")
      .lean(),
    Settlement.find({ groupId: { $in: groupIds }, $or: [{ from: me }, { to: me }] })
      .select("groupId from to amountPaise")
      .lean(),
  ]);

  const friendIds = new Set<string>();
  const perFriend = new Map<string, FriendGroup[]>();

  for (const g of groups) {
    const id = String(g._id);
    for (const m of g.members) if (String(m) !== me) friendIds.add(String(m));

    const owed = pairwiseBalances(
      me,
      expenses.filter((e) => String(e.groupId) === id),
      settlements.filter((s) => String(s.groupId) === id),
    );
    for (const [friendId, netPaise] of owed) {
      if (netPaise === 0) continue;
      friendIds.add(friendId);
      perFriend.set(friendId, [...(perFriend.get(friendId) ?? []), { group: { id, name: g.name }, netPaise }]);
    }
  }

  const users = await User.find({ _id: { $in: [...friendIds] } }).select("name avatar").lean();
  const friends = users
    .map((u) => {
      const id = String(u._id);
      const byGroup = (perFriend.get(id) ?? []).sort((a, b) => Math.abs(b.netPaise) - Math.abs(a.netPaise));
      return {
        user: { id, name: u.name, avatar: u.avatar ?? null },
        // Positive = they owe you, negative = you owe them
        netPaise: byGroup.reduce((sum, g) => sum + g.netPaise, 0),
        groups: byGroup,
      };
    })
    .sort((a, b) => a.user.name.localeCompare(b.user.name));

  res.json({ friends });
});
