import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { Expense } from "../models/Expense.js";
import { Settlement } from "../models/Settlement.js";
import { Group, MAX_GROUP_MEMBERS, MEMBER_FIELDS, toPublicGroup } from "../models/Group.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../utils/httpError.js";
import { memberGroup, objectId } from "../utils/group-access.js";
import { findUserByIdentifier } from "../utils/identifier.js";
import { groupNets } from "../services/balances.js";
import { expensesRouter } from "./expenses.js";
import { settlementsRouter } from "./settlements.js";

export const groupsRouter = Router();
groupsRouter.use(requireAuth);
groupsRouter.use("/:id", expensesRouter);
groupsRouter.use("/:id", settlementsRouter);

const identifierSchema = z.string().trim().min(1, "Enter an email or mobile number");

const createSchema = z.object({
  name: z.string().trim().min(1, "Group name is required").max(60),
  // Emails or mobile numbers of people who already have an account
  members: z.array(identifierSchema).max(MAX_GROUP_MEMBERS - 1).default([]),
});

const addMemberSchema = z.object({ identifier: identifierSchema });

async function resolveUserId(identifier: string) {
  const user = await findUserByIdentifier(identifier);
  if (!user) {
    throw new HttpError(404, `No account found for "${identifier}". Ask them to sign up first.`);
  }
  return user._id;
}

// A group and everything recorded in it
const deleteGroupData = (groupId: Types.ObjectId) =>
  Promise.all([Group.deleteOne({ _id: groupId }), Expense.deleteMany({ groupId }), Settlement.deleteMany({ groupId })]);

const present = (group: Awaited<ReturnType<typeof memberGroup>>) =>
  toPublicGroup(group as unknown as Parameters<typeof toPublicGroup>[0]);

groupsRouter.get("/", async (req, res) => {
  const groups = await Group.find({ members: req.userId }).sort({ updatedAt: -1 }).populate("members", MEMBER_FIELDS);
  res.json({ groups: groups.map(present) });
});

groupsRouter.post("/", async (req, res) => {
  const body = createSchema.parse(req.body);

  const ids = new Map<string, Types.ObjectId>();
  ids.set(req.userId!, new Types.ObjectId(req.userId));
  for (const identifier of body.members) {
    const id = await resolveUserId(identifier);
    ids.set(String(id), id);
  }

  const created = await Group.create({
    name: body.name,
    createdBy: req.userId,
    members: [...ids.values()],
  });

  res.status(201).json({ group: present(await memberGroup(String(created._id), req.userId!)) });
});

groupsRouter.get("/:id", async (req, res) => {
  res.json({ group: present(await memberGroup(req.params.id, req.userId!)) });
});

groupsRouter.post("/:id/members", async (req, res) => {
  const { identifier } = addMemberSchema.parse(req.body);
  const group = await memberGroup(req.params.id, req.userId!);

  const newId = await resolveUserId(identifier);
  if (group.members.some((m) => String(m._id) === String(newId))) throw new HttpError(409, "Already in this group");
  if (group.members.length >= MAX_GROUP_MEMBERS) throw new HttpError(400, `A group can have at most ${MAX_GROUP_MEMBERS} members`);

  await Group.updateOne({ _id: group._id }, { $addToSet: { members: newId } });
  res.status(201).json({ group: present(await memberGroup(req.params.id, req.userId!)) });
});

// Remove someone (creator only) or leave the group yourself.
groupsRouter.delete("/:id/members/:userId", async (req, res) => {
  const group = await memberGroup(req.params.id, req.userId!);
  const targetId = String(objectId(req.params.userId, "Member not found"));
  const isSelf = targetId === req.userId;

  if (!group.members.some((m) => String(m._id) === targetId)) throw new HttpError(404, "Member not found");
  if (!isSelf && String(group.createdBy) !== req.userId) throw new HttpError(403, "Only the group creator can remove members");

  const net = (await groupNets(group._id)).get(targetId) ?? 0;
  if (net !== 0) {
    throw new HttpError(409, isSelf ? "You have an unsettled balance in this group. Settle up before leaving." : "This member has an unsettled balance. They need to settle up first.");
  }

  const remaining = group.members.filter((m) => String(m._id) !== targetId);
  if (remaining.length === 0) {
    await deleteGroupData(group._id);
  } else {
    // If the creator leaves, ownership passes to the longest-standing remaining member.
    const createdBy = String(group.createdBy) === targetId ? remaining[0]._id : group.createdBy;
    await Group.updateOne({ _id: group._id }, { $pull: { members: targetId }, $set: { createdBy } });
  }
  res.status(204).end();
});

groupsRouter.delete("/:id", async (req, res) => {
  const group = await memberGroup(req.params.id, req.userId!);
  if (String(group.createdBy) !== req.userId) throw new HttpError(403, "Only the group creator can delete the group");
  await deleteGroupData(group._id);
  res.status(204).end();
});
