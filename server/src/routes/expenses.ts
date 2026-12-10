import { Router, type Request } from "express";
import { z } from "zod";
import { Expense, toPublicExpense } from "../models/Expense.js";
import { groupBalances } from "../services/balances.js";
import { HttpError } from "../utils/httpError.js";
import { memberGroup, objectId } from "../utils/group-access.js";
import { computeSplits, splitUsers } from "../utils/splits.js";

// Mounted at /groups/:id (after auth) -> /expenses and /balances
export const expensesRouter = Router({ mergeParams: true });

// `id` comes from the parent route (/groups/:id); Express does not type merged params.
const groupIdOf = (req: Request) => (req.params as { id: string }).id;

const MAX_AMOUNT_PAISE = 1_000_000_000; // ₹1 crore

const userId = z.string().min(1);
const MAX_PEOPLE = 50;

const common = {
  description: z.string().trim().min(1, "Add a description").max(100),
  amountPaise: z.number().int("Amount must be in whole paise").min(1, "Amount must be more than zero").max(MAX_AMOUNT_PAISE),
  paidBy: userId,
  date: z.coerce.date().optional(),
};

// `splitType` defaults to "equal" when left out.
const createSchema = z.preprocess(
  (v) => (v && typeof v === "object" && !("splitType" in v) ? { ...v, splitType: "equal" } : v),
  z.discriminatedUnion("splitType", [
    z.object({
      ...common,
      splitType: z.literal("equal"),
      participants: z.array(userId).min(1, "Pick at least one person to split with").max(MAX_PEOPLE),
    }),
    z.object({
      ...common,
      splitType: z.literal("exact"),
      amounts: z
        .array(z.object({ user: userId, amountPaise: z.number().int().min(0).max(MAX_AMOUNT_PAISE) }))
        .min(1, "Pick at least one person to split with")
        .max(MAX_PEOPLE),
    }),
    z.object({
      ...common,
      splitType: z.literal("percent"),
      percentages: z
        .array(z.object({ user: userId, percent: z.number().min(0).max(100) }))
        .min(1, "Pick at least one person to split with")
        .max(MAX_PEOPLE),
    }),
    z.object({
      ...common,
      splitType: z.literal("shares"),
      shares: z
        .array(z.object({ user: userId, shares: z.number().int().min(0).max(1000) }))
        .min(1, "Pick at least one person to split with")
        .max(MAX_PEOPLE),
    }),
  ]),
);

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

type Group = Awaited<ReturnType<typeof memberGroup>>;
type Body = z.infer<typeof createSchema>;

/**
 * Everyone on an expense must be in the group. When editing, people already on the expense
 * may stay even if they've since left the group, so old expenses can still be corrected.
 */
function assertPeopleAllowed(group: Group, body: Body, alreadyOnExpense: string[] = []) {
  const allowed = new Set([...group.members.map((m) => String(m._id)), ...alreadyOnExpense]);
  for (const id of [body.paidBy, ...splitUsers(body)]) {
    if (!allowed.has(id)) throw new HttpError(400, "Everyone on an expense must be a member of the group");
  }
}

async function findExpense(group: Group, expenseId: string) {
  const expense = await Expense.findOne({ _id: objectId(expenseId, "Expense not found"), groupId: group._id });
  if (!expense) throw new HttpError(404, "Expense not found");
  return expense;
}

/** The person who added an expense, or the group owner, can change or delete it. */
function assertCanModify(group: Group, expense: { createdBy: unknown }, userId: string, action: "edit" | "delete") {
  if (String(expense.createdBy) !== userId && String(group.createdBy) !== userId) {
    throw new HttpError(403, `Only the person who added this expense or the group owner can ${action} it`);
  }
}

expensesRouter.post("/expenses", async (req, res) => {
  const body = createSchema.parse(req.body);
  const group = await memberGroup(groupIdOf(req), req.userId!);

  const splits = computeSplits(body.amountPaise, body);
  assertPeopleAllowed(group, body);

  const expense = await Expense.create({
    groupId: group._id,
    description: body.description,
    amountPaise: body.amountPaise,
    paidBy: body.paidBy,
    splitType: body.splitType,
    splits,
    date: body.date ?? new Date(),
    createdBy: req.userId,
  });

  res.status(201).json({ expense: await loadPublic(expense._id) });
});

expensesRouter.get("/expenses/:expenseId", async (req, res) => {
  const group = await memberGroup(groupIdOf(req), req.userId!);
  const expense = await findExpense(group, String(req.params.expenseId));
  res.json({ expense: await loadPublic(expense._id) });
});

// Replaces the expense's details and split. Leaving out `date` keeps the current one.
expensesRouter.put("/expenses/:expenseId", async (req, res) => {
  const body = createSchema.parse(req.body);
  const group = await memberGroup(groupIdOf(req), req.userId!);
  const expense = await findExpense(group, String(req.params.expenseId));
  assertCanModify(group, expense, req.userId!, "edit");

  const splits = computeSplits(body.amountPaise, body);
  assertPeopleAllowed(group, body, [String(expense.paidBy), ...expense.splits.map((s) => String(s.user))]);

  expense.set({
    description: body.description,
    amountPaise: body.amountPaise,
    paidBy: body.paidBy,
    splitType: body.splitType,
    splits,
    ...(body.date && { date: body.date }),
  });
  await expense.save();

  res.json({ expense: await loadPublic(expense._id) });
});

expensesRouter.delete("/expenses/:expenseId", async (req, res) => {
  const group = await memberGroup(groupIdOf(req), req.userId!);
  const expense = await findExpense(group, String(req.params.expenseId));
  assertCanModify(group, expense, req.userId!, "delete");
  await expense.deleteOne();
  res.status(204).end();
});

expensesRouter.get("/balances", async (req, res) => {
  const group = await memberGroup(groupIdOf(req), req.userId!);
  res.json(await groupBalances(group._id));
});
