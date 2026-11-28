import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { ConvexError } from "convex/values";
import { requireUser as getAuthUser, getAccessibleUser } from "./lib/access.ts";

export const list = query({
  args: {},
  handler: async (ctx) => {
    const user = await getAccessibleUser(ctx);
    if (!user) return [];
    return await ctx.db
      .query("tasks")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(200);
  },
});

export const listPinned = query({
  args: {},
  handler: async (ctx) => {
    const user = await getAccessibleUser(ctx);
    if (!user) return [];
    return await ctx.db
      .query("tasks")
      .withIndex("by_user_pinned", (q) => q.eq("userId", user._id).eq("isPinned", true))
      .take(20);
  },
});

export const create = mutation({
  args: {
    title: v.string(),
    description: v.optional(v.string()),
    priority: v.union(v.literal("low"), v.literal("medium"), v.literal("high"), v.literal("urgent")),
    dueDate: v.optional(v.string()),
    isPinned: v.boolean(),
    isPasswordProtected: v.boolean(),
    passwordHash: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getAuthUser(ctx);
    return await ctx.db.insert("tasks", {
      userId: user._id,
      status: "pending",
      ...args,
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("tasks"),
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    priority: v.optional(v.union(v.literal("low"), v.literal("medium"), v.literal("high"), v.literal("urgent"))),
    status: v.optional(v.union(v.literal("pending"), v.literal("in_progress"), v.literal("completed"))),
    dueDate: v.optional(v.string()),
    isPinned: v.optional(v.boolean()),
    isPasswordProtected: v.optional(v.boolean()),
    passwordHash: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getAuthUser(ctx);
    const task = await ctx.db.get(args.id);
    if (!task || task.userId !== user._id) {
      throw new ConvexError({ message: "Not found", code: "NOT_FOUND" });
    }
    const { id, ...updates } = args;
    await ctx.db.patch(id, updates);
  },
});

export const remove = mutation({
  args: { id: v.id("tasks") },
  handler: async (ctx, args) => {
    const user = await getAuthUser(ctx);
    const task = await ctx.db.get(args.id);
    if (!task || task.userId !== user._id) {
      throw new ConvexError({ message: "Not found", code: "NOT_FOUND" });
    }
    await ctx.db.delete(args.id);
  },
});
