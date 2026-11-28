import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { ConvexError } from "convex/values";
import { isRegistrationOpen } from "./lib/access.ts";

export const updateCurrentUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const existing = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        name: identity.name,
        email: identity.email,
        avatar: identity.profileUrl,
      });
      return existing._id;
    }

    // Admin can close self-registration; new accounts are then not created
    if (!(await isRegistrationOpen(ctx))) return null;

    return await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      name: identity.name,
      email: identity.email,
      avatar: identity.profileUrl,
      isAdmin: false,
      theme: "system",
      language: "en",
    });
  },
});

export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    return await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
  },
});

export const updateSettings = mutation({
  args: {
    theme: v.optional(v.string()),
    language: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError({ message: "Not authenticated", code: "UNAUTHENTICATED" });

    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user) throw new ConvexError({ message: "User not found", code: "NOT_FOUND" });

    await ctx.db.patch(user._id, args);
  },
});

export const updateDisplayName = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError({ message: "Not authenticated", code: "UNAUTHENTICATED" });

    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user) throw new ConvexError({ message: "User not found", code: "NOT_FOUND" });

    const trimmed = args.name.trim();
    if (!trimmed) throw new ConvexError({ message: "Name cannot be empty", code: "BAD_REQUEST" });

    await ctx.db.patch(user._id, { name: trimmed });
  },
});

export const getAllUsers = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!user?.isAdmin) return [];
    return await ctx.db.query("users").collect();
  },
});

export const toggleAdminStatus = mutation({
  args: { targetUserId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError({ message: "Not authenticated", code: "UNAUTHENTICATED" });

    const caller = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!caller?.isAdmin) throw new ConvexError({ message: "Forbidden", code: "FORBIDDEN" });

    const target = await ctx.db.get(args.targetUserId);
    if (!target) throw new ConvexError({ message: "User not found", code: "NOT_FOUND" });

    // Prevent removing own admin
    if (target._id === caller._id) throw new ConvexError({ message: "Cannot change your own admin status", code: "BAD_REQUEST" });

    await ctx.db.patch(target._id, { isAdmin: !target.isAdmin });
  },
});

export const deleteUser = mutation({
  args: { targetUserId: v.id("users") },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError({ message: "Not authenticated", code: "UNAUTHENTICATED" });

    const caller = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (!caller?.isAdmin) throw new ConvexError({ message: "Forbidden", code: "FORBIDDEN" });

    const target = await ctx.db.get(args.targetUserId);
    if (!target) throw new ConvexError({ message: "User not found", code: "NOT_FOUND" });
    if (target._id === caller._id) throw new ConvexError({ message: "Cannot delete yourself", code: "BAD_REQUEST" });

    await ctx.db.delete(target._id);
  },
});
