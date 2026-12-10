import type { Types } from "mongoose";
import { Expense, toLiteUser } from "../models/Expense.js";
import { User } from "../models/User.js";
import { netBalances, simplifyDebts } from "../utils/money.js";

/** Net balance per user id for a group, from its expenses. */
export async function groupNets(groupId: Types.ObjectId) {
  const expenses = await Expense.find({ groupId }).select("paidBy amountPaise splits").lean();
  return netBalances(expenses);
}

/** Balances and a short list of "who pays whom", with names (including people who have since left). */
export async function groupBalances(groupId: Types.ObjectId) {
  const nets = await groupNets(groupId);
  const debts = simplifyDebts(nets);

  const users = await User.find({ _id: { $in: [...nets.keys()] } }).select("name").lean();
  const lite = new Map(users.map((u) => [String(u._id), toLiteUser(u)]));
  const person = (id: string) => lite.get(id) ?? { id, name: "Unknown" };

  return {
    balances: [...nets].map(([id, netPaise]) => ({ user: person(id), netPaise })),
    debts: debts.map((d) => ({ from: person(d.from), to: person(d.to), amountPaise: d.amountPaise })),
  };
}
