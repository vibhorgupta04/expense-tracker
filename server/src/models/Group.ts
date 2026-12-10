import { Schema, Types, model } from "mongoose";
import { toPublicUser } from "./User.js";

export const MAX_GROUP_MEMBERS = 50;

const groupSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    members: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true },
);

// "My groups" lookups
groupSchema.index({ members: 1 });

export const Group = model("Group", groupSchema);

type PopulatedMember = Parameters<typeof toPublicUser>[0];

export const toPublicGroup = (g: {
  _id: unknown;
  name: string;
  createdBy: Types.ObjectId;
  members: PopulatedMember[];
  createdAt?: Date;
}) => ({
  id: String(g._id),
  name: g.name,
  createdBy: String(g.createdBy),
  members: g.members.map(toPublicUser),
  createdAt: g.createdAt,
});

export const MEMBER_FIELDS = "name email mobile avatar";
