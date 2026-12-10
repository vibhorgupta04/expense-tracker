import { Schema, Types, model } from "mongoose";

export const SPLIT_TYPES = ["equal", "exact", "percent", "shares"] as const;

const splitSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    // This person's share, in paise
    owedPaise: { type: Number, required: true, min: 0 },
    // What was entered for this person: their percentage or number of shares. Lets the split be edited later.
    value: { type: Number },
  },
  { _id: false },
);

const expenseSchema = new Schema(
  {
    groupId: { type: Schema.Types.ObjectId, ref: "Group", required: true },
    description: { type: String, required: true, trim: true },
    // Total in paise (integer)
    amountPaise: { type: Number, required: true, min: 1 },
    paidBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    splitType: { type: String, enum: SPLIT_TYPES, default: "equal" },
    splits: { type: [splitSchema], required: true },
    date: { type: Date, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

expenseSchema.index({ groupId: 1, date: -1 });
// Activity feed: newest additions first
expenseSchema.index({ groupId: 1, createdAt: -1 });

export const Expense = model("Expense", expenseSchema);

type Named = { _id: unknown; name: string };

export const toLiteUser = (u: Named) => ({ id: String(u._id), name: u.name });

export const toPublicExpense = (e: {
  _id: unknown;
  description: string;
  amountPaise: number;
  splitType?: string | null;
  paidBy: Named;
  splits: { user: Named; owedPaise: number; value?: number | null }[];
  date: Date;
  createdBy: Types.ObjectId;
}) => ({
  id: String(e._id),
  description: e.description,
  amountPaise: e.amountPaise,
  splitType: e.splitType ?? "equal",
  paidBy: toLiteUser(e.paidBy),
  splits: e.splits.map((s) => ({
    user: toLiteUser(s.user),
    owedPaise: s.owedPaise,
    ...(s.value != null && { value: s.value }),
  })),
  date: e.date,
  createdBy: String(e.createdBy),
});
