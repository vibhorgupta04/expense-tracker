import { Types } from "mongoose";
import { Group, MEMBER_FIELDS } from "../models/Group.js";
import { HttpError } from "./httpError.js";

export function objectId(value: string, notFound = "Group not found") {
  if (!Types.ObjectId.isValid(value)) throw new HttpError(404, notFound);
  return new Types.ObjectId(value);
}

/** Loads a group the caller belongs to. Non-members get 404 so group ids don't leak. */
export async function memberGroup(groupId: string, userId: string) {
  const group = await Group.findOne({ _id: objectId(groupId), members: userId }).populate("members", MEMBER_FIELDS);
  if (!group) throw new HttpError(404, "Group not found");
  return group;
}
