import { z } from "zod";
import { User } from "../models/User.js";

// Accepts "9876543210", "+91 98765 43210", "09876543210" -> "9876543210"
export const normalizeMobile = (v: string) => v.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, "");

export const mobileSchema = z
  .string()
  .transform(normalizeMobile)
  .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"));

/** Filter that matches a user by email (contains "@") or by mobile number. */
export const identifierQuery = (identifier: string) =>
  identifier.includes("@") ? { email: identifier.trim().toLowerCase() } : { mobile: normalizeMobile(identifier.trim()) };

export const findUserByIdentifier = (identifier: string) => User.findOne(identifierQuery(identifier));
