import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { User, toPublicUser } from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../utils/httpError.js";
import { identifierQuery, mobileSchema } from "../utils/identifier.js";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../utils/tokens.js";

export const authRouter = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.email().transform((v) => v.toLowerCase()),
  mobile: mobileSchema,
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
});

const loginSchema = z.object({
  // email or mobile number
  identifier: z.string().trim().min(1),
  password: z.string().min(1),
});

async function issueTokens(user: { _id: unknown; tokenVersion?: number | null }) {
  const id = String(user._id);
  return {
    accessToken: signAccessToken(id),
    refreshToken: signRefreshToken(id, user.tokenVersion ?? 0),
  };
}

authRouter.post("/register", async (req, res) => {
  const body = registerSchema.parse(req.body);

  const existing = await User.findOne({ $or: [{ email: body.email }, { mobile: body.mobile }] });
  if (existing) {
    throw new HttpError(409, existing.email === body.email ? "Email already registered" : "Mobile number already registered");
  }

  const user = await User.create({
    name: body.name,
    email: body.email,
    mobile: body.mobile,
    passwordHash: await bcrypt.hash(body.password, 12),
  });

  res.status(201).json({ user: toPublicUser(user), ...(await issueTokens(user)) });
});

authRouter.post("/login", async (req, res) => {
  const { identifier, password } = loginSchema.parse(req.body);

  const user = await User.findOne(identifierQuery(identifier)).select("+passwordHash +tokenVersion");
  // Same message for unknown user and wrong password
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, "Invalid credentials");
  }

  res.json({ user: toPublicUser(user), ...(await issueTokens(user)) });
});

authRouter.post("/refresh", async (req, res) => {
  const { refreshToken } = z.object({ refreshToken: z.string().min(1) }).parse(req.body);

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new HttpError(401, "Invalid refresh token");
  }

  const user = await User.findById(payload.sub).select("+tokenVersion");
  if (!user || (user.tokenVersion ?? 0) !== payload.v) throw new HttpError(401, "Invalid refresh token");

  res.json(await issueTokens(user));
});

// Invalidates all refresh tokens for the user
authRouter.post("/logout", requireAuth, async (req, res) => {
  await User.updateOne({ _id: req.userId }, { $inc: { tokenVersion: 1 } });
  res.status(204).end();
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throw new HttpError(401, "User no longer exists");
  res.json({ user: toPublicUser(user) });
});
