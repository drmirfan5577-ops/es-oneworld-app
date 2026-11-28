import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel.d.ts";

type Ctx = QueryCtx | MutationCtx;

export const SECURITY_KEYS = {
  allowRegistration: "allow_registration",
  lockdownMode: "lockdown_mode",
  chatDailyLimit: "chat_daily_limit",
} as const;

export async function getSetting(ctx: Ctx, key: string): Promise<string | null> {
  const row = await ctx.db
    .query("appSettings")
    .withIndex("by_key", (q) => q.eq("key", key))
    .first();
  return row?.value ?? null;
}

export async function isLockdown(ctx: Ctx): Promise<boolean> {
  return (await getSetting(ctx, SECURITY_KEYS.lockdownMode)) === "true";
}

export async function isRegistrationOpen(ctx: Ctx): Promise<boolean> {
  return (await getSetting(ctx, SECURITY_KEYS.allowRegistration)) !== "false";
}

/** 0 means unlimited */
export async function getChatDailyLimit(ctx: Ctx): Promise<number> {
  const raw = await getSetting(ctx, SECURITY_KEYS.chatDailyLimit);
  const n = raw ? parseInt(raw, 10) : 0;
  return Number.isFinite(n) && n > 0 ? n : 0;
}

async function findUser(ctx: Ctx): Promise<Doc<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return await ctx.db
    .query("users")
    .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
    .unique();
}

/** Returns the current user if they may use the app right now, otherwise null. For queries. */
export async function getAccessibleUser(ctx: Ctx): Promise<Doc<"users"> | null> {
  const user = await findUser(ctx);
  if (!user) return null;
  if (!user.isAdmin && (await isLockdown(ctx))) return null;
  return user;
}

/** Throws unless the current user exists and may use the app (lockdown blocks non-admins). */
export async function requireUser(ctx: Ctx): Promise<Doc<"users">> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new ConvexError({ message: "Not authenticated", code: "UNAUTHENTICATED" });
  const user = await findUser(ctx);
  if (!user) throw new ConvexError({ message: "User not found", code: "NOT_FOUND" });
  if (!user.isAdmin && (await isLockdown(ctx))) {
    throw new ConvexError({ message: "The app is temporarily locked by the admin", code: "FORBIDDEN" });
  }
  return user;
}
