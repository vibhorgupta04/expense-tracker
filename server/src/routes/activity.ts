import { Router } from "express";
import { Expense } from "../models/Expense.js";
import { Group } from "../models/Group.js";
import { Settlement } from "../models/Settlement.js";
import { requireAuth } from "../middleware/auth.js";

// The latest expenses and payments added in any of your groups, newest first.
export const activityRouter = Router();
activityRouter.use(requireAuth);

const LIMIT = 50;

type Named = { _id: unknown; name: string };
const lite = (u: Named | null | undefined) => (u ? { id: String(u._id), name: u.name } : { id: "", name: "Someone" });

activityRouter.get("/", async (req, res) => {
  const me = req.userId!;
  const groups = await Group.find({ members: me }).select("name").lean();
  const groupName = new Map(groups.map((g) => [String(g._id), g.name]));
  const groupIds = groups.map((g) => g._id);

  const [expenses, settlements] = await Promise.all([
    Expense.find({ groupId: { $in: groupIds } })
      .sort({ createdAt: -1 })
      .limit(LIMIT)
      .select("groupId description amountPaise paidBy splits createdBy createdAt")
      .populate<{ paidBy: Named; createdBy: Named }>([
        { path: "paidBy", select: "name" },
        { path: "createdBy", select: "name" },
      ])
      .lean(),
    Settlement.find({ groupId: { $in: groupIds } })
      .sort({ createdAt: -1 })
      .limit(LIMIT)
      .select("groupId from to amountPaise createdBy createdAt")
      .populate<{ from: Named; to: Named; createdBy: Named }>([
        { path: "from", select: "name" },
        { path: "to", select: "name" },
        { path: "createdBy", select: "name" },
      ])
      .lean(),
  ]);

  const group = (id: unknown) => ({ id: String(id), name: groupName.get(String(id)) ?? "a group" });

  const items = [
    ...expenses.map((e) => {
      const myShare = e.splits.find((s) => String(s.user) === me)?.owedPaise ?? 0;
      const paidByMe = String(e.paidBy?._id) === me;
      return {
        type: "expense" as const,
        id: String(e._id),
        group: group(e.groupId),
        createdAt: e.createdAt,
        actor: lite(e.createdBy),
        description: e.description,
        amountPaise: e.amountPaise,
        paidBy: lite(e.paidBy),
        // Positive = you get back, negative = you owe, 0 = not involved or paid only for yourself
        myPaise: paidByMe ? e.amountPaise - myShare : -myShare,
        involved: paidByMe || myShare > 0,
      };
    }),
    ...settlements.map((s) => ({
      type: "settlement" as const,
      id: String(s._id),
      group: group(s.groupId),
      createdAt: s.createdAt,
      actor: lite(s.createdBy),
      from: lite(s.from),
      to: lite(s.to),
      amountPaise: s.amountPaise,
    })),
  ]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, LIMIT);

  res.json({ activity: items });
});
