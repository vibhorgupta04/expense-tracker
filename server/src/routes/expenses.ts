import { Router, type Request } from "express";
import { z } from "zod";
import { Expense, toPublicExpense } from "../models/Expense.js";
import { groupBalances } from "../services/balances.js";
import { HttpError } from "../utils/httpError.js";
import { memberGroup, objectId } from "../utils/group-access.js";
import { splitEqual } from "../utils/money.js";

// Mounted at /groups/:id (after auth) -> /expenses and /balances
export const expensesRouter = Router({ mergeParams: true });

// `id` comes from the parent route (/groups/:id); Express does not type merged params.
const groupIdOf = (req: Request) => (req.params as { id: string }).id;

const MAX_AMOUNT_PAISE = 1_000_000_000; // ₹1 crore

const createSchema = z.object({
  description: z.string().trim().min(1, "Add a description").max(100),
  amountPaise: z.number().int("Amount must be in whole paise").min(1, "Amount must be more than zero").max(MAX_AMOUNT_PAISE),
  paidBy: z.string().min(1),
  // Everyone sharing this expense (equal split)
  participants: z.array(z.string().min(1)).min(1, "Pick at least one person to split with"),
  date: z.coerce.date().optional(),
});

const populateNames = [
  { path: "paidBy", select: "name" },
  { path: "splits.user", select: "name" },
];

const loadPublic = async (id: unknown) =>
  toPublicExpense((await Expense.findById(id).populate(populateNames)) as unknown as Parameters<typeof toPublicExpense>[0]);

expensesRouter.get("/expenses", async (req, res) => {
  const group = await memberGroup(groupIdOf(req), req.userId!);
  const expenses = await Expense.find({ groupId: group._id })
    .sort({ date: -1, createdAt: -1 })
    .limit(200)
    .populate(populateNames);
  res.json({ expenses: expenses.map((e) => toPublicExpense(e as unknown as Parameters<typeof toPublicExpense>[0])) });
});

expensesRouter.post("/expenses", async (req, res) => {
  const body = createSchema.parse(req.body);
  const group = await memberGroup(groupIdOf(req), req.userId!);

  const memberIds = new Set(group.members.map((m) => String(m._id)));
  const participants = [...new Set(body.participants)];
  for (const id of [body.paidBy, ...participants]) {
    if (!memberIds.has(id)) throw new HttpError(400, "Everyone on an expense must be a member of the group");
  }

  const expense = await Expense.create({
    groupId: group._id,
    description: body.description,
    amountPaise: body.amountPaise,
    paidBy: body.paidBy,
    splitType: "equal",
    splits: splitEqual(body.amountPaise, participants),
    date: body.date ?? new Date(),
    createdBy: req.userId,
  });

  res.status(201).json({ expense: await loadPublic(expense._id) });
});

// The person who added an expense, or the group owner, can delete it.
expensesRouter.delete("/expenses/:expenseId", async (req, res) => {
  const group = await memberGroup(groupIdOf(req), req.userId!);
  const expense = await Expense.findOne({ _id: objectId(String(req.params.expenseId), "Expense not found"), groupId: group._id });
  if (!expense) throw new HttpError(404, "Expense not found");

  if (String(expense.createdBy) !== req.userId && String(group.createdBy) !== req.userId) {
    throw new HttpError(403, "Only the person who added this expense or the group owner can delete it");
  }
  await expense.deleteOne();
  res.status(204).end();
});

expensesRouter.get("/balances", async (req, res) => {
  const group = await memberGroup(groupIdOf(req), req.userId!);
  res.json(await groupBalances(group._id));
});
