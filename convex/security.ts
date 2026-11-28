import { v } from "convex/values";
import { mutation, query, internalMutation } from "./_generated/server";
import { ConvexError } from "convex/values";
import {
  getChatDailyLimit,
  isLockdown,
  isRegistrationOpen,
  requireUser,
} from "./lib/access.ts";

const MAX_ACTIVITY_ROWS = 10;

function utcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Tells the frontend whether the signed-in user may use the app. */
export const getMyAccess = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return { status: "signed_out" as const };
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user) {
      const open = await isRegistrationOpen(ctx);
      return { status: open ? ("pending" as const) : ("registration_closed" as const) };
    }
    if (!user.isAdmin && (await isLockdown(ctx))) return { status: "lockdown" as const };
    return { status: "ok" as const };
  },
});

/** Records a login for the current browser session. */
export const recordLogin = mutation({
  args: { device: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    await ctx.db.insert("loginActivity", {
      userId: user._id,
      device: args.device.slice(0, 120),
      loggedInAt: new Date().toISOString(),
    });
    // Keep only the most recent rows
    const old = await ctx.db
      .query("loginActivity")
      .withIndex("by_user_and_loggedInAt", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(MAX_ACTIVITY_ROWS + 20);
    for (const row of old.slice(MAX_ACTIVITY_ROWS)) await ctx.db.delete(row._id);
    return null;
  },
});

export const listMyLogins = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user) return [];
    return await ctx.db
      .query("loginActivity")
      .withIndex("by_user_and_loggedInAt", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(MAX_ACTIVITY_ROWS);
  },
});

/** Today's AI chat usage for the current user. limit 0 = unlimited. */
export const getMyChatUsage = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user) return null;
    const limit = user.isAdmin ? 0 : await getChatDailyLimit(ctx);
    const row = await ctx.db
      .query("chatUsage")
      .withIndex("by_user_and_day", (q) => q.eq("userId", user._id).eq("day", utcDay()))
      .unique();
    return { used: row?.count ?? 0, limit };
  },
});

/** Called by the AI action before generating. Throws when over the daily limit. */
export const consumeChatQuota = internalMutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const limit = user.isAdmin ? 0 : await getChatDailyLimit(ctx);
    const day = utcDay();
    const row = await ctx.db
      .query("chatUsage")
      .withIndex("by_user_and_day", (q) => q.eq("userId", user._id).eq("day", day))
      .unique();
    const used = row?.count ?? 0;
    if (limit > 0 && used >= limit) {
      throw new ConvexError({
        message: `Daily AI message limit reached (${limit}). Try again tomorrow.`,
        code: "FORBIDDEN",
      });
    }
    if (row) await ctx.db.patch(row._id, { count: used + 1 });
    else await ctx.db.insert("chatUsage", { userId: user._id, day, count: 1 });
    return null;
  },
});
