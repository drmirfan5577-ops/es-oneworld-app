import { query, mutation } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { requireUser as requireAccessibleUser } from "./lib/access.ts";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel.d.ts";

async function requireUser(ctx: QueryCtx | MutationCtx): Promise<Id<"users">> {
  return (await requireAccessibleUser(ctx))._id;
}

// ── Profiles ──────────────────────────────────────────────────────────────────

export const listProfiles = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);
    return ctx.db.query("browserProfiles").withIndex("by_user", (q) => q.eq("userId", userId)).collect();
  },
});

export const addProfile = mutation({
  args: { name: v.string(), color: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    // Deactivate all existing profiles
    const existing = await ctx.db.query("browserProfiles").withIndex("by_user", (q) => q.eq("userId", userId)).collect();
    for (const p of existing) {
      await ctx.db.patch(p._id, { isActive: false });
    }
    return ctx.db.insert("browserProfiles", { userId, name: args.name, color: args.color, isActive: true });
  },
});

export const setActiveProfile = mutation({
  args: { profileId: v.id("browserProfiles") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const existing = await ctx.db.query("browserProfiles").withIndex("by_user", (q) => q.eq("userId", userId)).collect();
    for (const p of existing) {
      await ctx.db.patch(p._id, { isActive: p._id === args.profileId });
    }
  },
});

export const deleteProfile = mutation({
  args: { profileId: v.id("browserProfiles") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const profile = await ctx.db.get(args.profileId);
    if (!profile || profile.userId !== userId) throw new ConvexError({ message: "Not found", code: "NOT_FOUND" });
    await ctx.db.delete(args.profileId);
  },
});

// ── Bookmarks ─────────────────────────────────────────────────────────────────

export const listBookmarks = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUser(ctx);
    return ctx.db.query("browserBookmarks").withIndex("by_user", (q) => q.eq("userId", userId)).collect();
  },
});

export const addBookmark = mutation({
  args: { title: v.string(), url: v.string(), favicon: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    return ctx.db.insert("browserBookmarks", { userId, title: args.title, url: args.url, favicon: args.favicon });
  },
});

export const deleteBookmark = mutation({
  args: { bookmarkId: v.id("browserBookmarks") },
  handler: async (ctx, args) => {
    const userId = await requireUser(ctx);
    const bookmark = await ctx.db.get(args.bookmarkId);
    if (!bookmark || bookmark.userId !== userId) throw new ConvexError({ message: "Not found", code: "NOT_FOUND" });
    await ctx.db.delete(args.bookmarkId);
  },
});
