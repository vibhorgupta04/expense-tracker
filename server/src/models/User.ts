import { Schema, model } from "mongoose";

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // 10-digit Indian mobile number, stored without country code
    mobile: { type: String, required: true, unique: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    avatar: { type: String },
    // Bump to invalidate every refresh token (logout / password change)
    tokenVersion: { type: Number, default: 0, select: false },
  },
  { timestamps: true },
);

export const User = model("User", userSchema);

export const toPublicUser = (u: { _id: unknown; name: string; email: string; mobile: string; avatar?: string | null }) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  mobile: u.mobile,
  avatar: u.avatar ?? null,
});
