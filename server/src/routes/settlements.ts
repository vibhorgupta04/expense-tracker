import { Router, type Request } from "express";
import { z } from "zod";
import { Settlement, toPublicSettlement } from "../models/Settlement.js";
import { HttpError } from "../utils/httpError.js";
import { memberGroup, objectId } from "../utils/group-access.js";

// Mounted at /groups/:id (after auth) -> /settlements
export const settlementsRouter = Router({ mergeParams: true });

// `id` comes from the parent route (/groups/:id); Express does not type merged params.
const groupIdOf = (req: Request) => (req.params as { id: string }).id;

const MAX_AMOUNT_PAISE = 1_000_000_000; // ₹1 crore

const createSchema = z.object({
  // `from` paid `to`
  from: z.string().min(1),
  to: z.string().min(1),
  amountPaise: z.number().int("Amount must be in whole paise").min(1, "Amount must be more than zero").max(MAX_AMOUNT_PAISE),
  date: z.coerce.date().optional(),
});

const populateNames = [
  { path: "from", select: "name" },
  { path: "to", select: "name" },
];

const present = (s: unknown) => toPublicSettlement(s as Parameters<typeof toPublicSettlement>[0]);

settlementsRouter.get("/settlements", async (req, res) => {
  const group = await memberGroup(groupIdOf(req), req.userId!);
  const settlements = await Settlement.find({ groupId: group._id }).sort({ date: -1, createdAt: -1 }).limit(200).populate(populateNames);
  res.json({ settlements: settlements.map(present) });
});

settlementsRouter.post("/settlements", async (req, res) => {
  const body = createSchema.parse(req.body);
  const group = await memberGroup(groupIdOf(req), req.userId!);

  if (body.from === body.to) throw new HttpError(400, "Pick two different people");
  const memberIds = new Set(group.members.map((m) => String(m._id)));
  if (!memberIds.has(body.from) || !memberIds.has(body.to)) throw new HttpError(400, "Both people must be members of the group");

  // Either person in the payment, or the group owner, can record it.
  if (req.userId !== body.from && req.userId !== body.to && req.userId !== String(group.createdBy)) {
    throw new HttpError(403, "You can only record payments you made or received");
  }

  const created = await Settlement.create({
    groupId: group._id,
    from: body.from,
    to: body.to,
    amountPaise: body.amountPaise,
    date: body.date ?? new Date(),
    createdBy: req.userId,
  });
  res.status(201).json({ settlement: present(await Settlement.findById(created._id).populate(populateNames)) });
});

// Undo a recorded payment: whoever recorded it, or the group owner.
settlementsRouter.delete("/settlements/:settlementId", async (req, res) => {
  const group = await memberGroup(groupIdOf(req), req.userId!);
  const settlement = await Settlement.findOne({
    _id: objectId(String(req.params.settlementId), "Payment not found"),
    groupId: group._id,
  });
  if (!settlement) throw new HttpError(404, "Payment not found");

  if (String(settlement.createdBy) !== req.userId && String(group.createdBy) !== req.userId) {
    throw new HttpError(403, "Only the person who recorded this payment or the group owner can undo it");
  }
  await settlement.deleteOne();
  res.status(204).end();
});
