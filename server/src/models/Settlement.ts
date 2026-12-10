import { Schema, Types, model } from "mongoose";
import { toLiteUser } from "./Expense.js";

// "from" paid "to" this amount outside the app (cash, UPI, ...). It reduces what from owes to.
const settlementSchema = new Schema(
  {
    groupId: { type: Schema.Types.ObjectId, ref: "Group", required: true },
    from: { type: Schema.Types.ObjectId, ref: "User", required: true },
    to: { type: Schema.Types.ObjectId, ref: "User", required: true },
    // Paise (integer)
    amountPaise: { type: Number, required: true, min: 1 },
    date: { type: Date, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

settlementSchema.index({ groupId: 1, date: -1 });
// Activity feed: newest additions first
settlementSchema.index({ groupId: 1, createdAt: -1 });

export const Settlement = model("Settlement", settlementSchema);

type Named = { _id: unknown; name: string };

export const toPublicSettlement = (s: {
  _id: unknown;
  from: Named;
  to: Named;
  amountPaise: number;
  date: Date;
  createdBy: Types.ObjectId;
}) => ({
  id: String(s._id),
  from: toLiteUser(s.from),
  to: toLiteUser(s.to),
  amountPaise: s.amountPaise,
  date: s.date,
  createdBy: String(s.createdBy),
});
