import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { ConvexError } from "convex/values";
import { requireUser as getAuthUser, getAccessibleUser } from "./lib/access.ts";

export const listSections = query({
  args: {},
  handler: async (ctx) => {
    const user = await getAccessibleUser(ctx);
    if (!user) return [];
    return await ctx.db
      .query("customSections")
      .withIndex("by_user_order", (q) => q.eq("userId", user._id))
      .order("asc")
      .take(50);
  },
});

export const addSection = mutation({
  args: {
    name: v.string(),
    icon: v.string(),
    color: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await getAuthUser(ctx);
    const existing = await ctx.db
      .query("customSections")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();
    return await ctx.db.insert("customSections", {
      userId: user._id,
      name: args.name,
      icon: args.icon,
      color: args.color,
      order: existing.length,
      isVisible: true,
    });
  },
});

export const updateSection = mutation({
  args: {
    id: v.id("customSections"),
    name: v.optional(v.string()),
    icon: v.optional(v.string()),
    color: v.optional(v.string()),
    isVisible: v.optional(v.boolean()),
    order: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await getAuthUser(ctx);
    const section = await ctx.db.get(args.id);
    if (!section || section.userId !== user._id) {
      throw new ConvexError({ message: "Not found", code: "NOT_FOUND" });
    }
    const { id, ...updates } = args;
    await ctx.db.patch(id, updates);
  },
});

export const deleteSection = mutation({
  args: { id: v.id("customSections") },
  handler: async (ctx, args) => {
    const user = await getAuthUser(ctx);
    const section = await ctx.db.get(args.id);
    if (!section || section.userId !== user._id) {
      throw new ConvexError({ message: "Not found", code: "NOT_FOUND" });
    }
    await ctx.db.delete(args.id);
  },
});

export const getLegalDocs = query({
  args: { type: v.optional(v.string()) },
  handler: async (ctx, args) => {
    if (args.type) {
      return await ctx.db
        .query("legalDocs")
        .withIndex("by_type", (q) => q.eq("type", args.type!))
        .first();
    }
    return await ctx.db.query("legalDocs").collect();
  },
});

export const upsertLegalDoc = mutation({
  args: {
    type: v.string(),
    title: v.string(),
    content: v.string(),
    version: v.string(),
    effectiveDate: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await getAuthUser(ctx);
    if (!user.isAdmin) throw new ConvexError({ message: "Forbidden", code: "FORBIDDEN" });
    const existing = await ctx.db
      .query("legalDocs")
      .withIndex("by_type", (q) => q.eq("type", args.type))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, args);
    } else {
      await ctx.db.insert("legalDocs", args);
    }
  },
});

export const getAppSettings = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("appSettings").collect();
  },
});

export const upsertAppSetting = mutation({
  args: { key: v.string(), value: v.string() },
  handler: async (ctx, args) => {
    const user = await getAuthUser(ctx);
    if (!user.isAdmin) throw new ConvexError({ message: "Forbidden", code: "FORBIDDEN" });
    const existing = await ctx.db
      .query("appSettings")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .first();
    if (existing) {
      await ctx.db.patch(existing._id, { value: args.value, updatedBy: user._id });
    } else {
      await ctx.db.insert("appSettings", { key: args.key, value: args.value, updatedBy: user._id });
    }
  },
});
