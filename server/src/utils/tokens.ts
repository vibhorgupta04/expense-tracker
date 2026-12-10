import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export type AccessPayload = { sub: string };
export type RefreshPayload = { sub: string; v: number };

export const signAccessToken = (userId: string) =>
  jwt.sign({ sub: userId } satisfies AccessPayload, env.JWT_ACCESS_SECRET, { expiresIn: "15m" });

export const signRefreshToken = (userId: string, version: number) =>
  jwt.sign({ sub: userId, v: version } satisfies RefreshPayload, env.JWT_REFRESH_SECRET, { expiresIn: "30d" });

export const verifyAccessToken = (token: string) =>
  jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessPayload;

export const verifyRefreshToken = (token: string) =>
  jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshPayload;
