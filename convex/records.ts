import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel.d.ts";
import { ConvexError } from "convex/values";
import { requireUser as getAuthUser, getAccessibleUser } from "./lib/access.ts";

const LIST_LIMIT = 100;
const SEARCH_LIMIT = 50;
// Upper bound for counting a single user's records per category
const COUNT_SCAN_LIMIT = 1000;

async function getOwnedRecord(ctx: MutationCtx, id: Id<"records">): Promise<Doc<"records">> {
  const user = await getAuthUser(ctx);
  const record = await ctx.db.get(id);
  if (!record || record.userId !== user._id) {
    throw new ConvexError({ message: "Not found", code: "NOT_FOUND" });
  }
  return record;
}

export const list = query({
  args: { category: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const user = await getAccessibleUser(ctx);
    if (!user) return [];
    const category = args.category;

    if (category) {
      return await ctx.db
        .query("records")
        .withIndex("by_user_category", (q) => q.eq("userId", user._id).eq("category", category))
        .order("desc")
        .take(LIST_LIMIT);
    }
    return await ctx.db
      .query("records")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(LIST_LIMIT);
  },
});

/** Full-text search across titles and content of all the user's records. */
export const search = query({
  args: { text: v.string() },
  handler: async (ctx, args) => {
    const user = await getAccessibleUser(ctx);
    const text = args.text.trim();
    if (!user || !text) return [];

    const [byTitle, byContent] = await Promise.all([
      ctx.db
        .query("records")
        .withSearchIndex("search_title", (q) => q.search("title", text).eq("userId", user._id))
        .take(SEARCH_LIMIT),
      ctx.db
        .query("records")
        .withSearchIndex("search_content", (q) => q.search("content", text).eq("userId", user._id))
        .take(SEARCH_LIMIT),
    ]);

    // Locked records only match on title so their hidden content isn't leaked by search
    const seen = new Set<string>();
    const results: Doc<"records">[] = [];
    for (const r of [...byTitle, ...byContent.filter((c) => !c.isPasswordProtected)]) {
      if (seen.has(r._id)) continue;
      seen.add(r._id);
      results.push(r);
    }
    return results.slice(0, SEARCH_LIMIT);
  },
});

export const categoryCounts = query({
  args: {},
  handler: async (ctx) => {
    const user = await getAccessibleUser(ctx);
    if (!user) return { total: 0, byCategory: {} };
    const rows = await ctx.db
      .query("records")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .take(COUNT_SCAN_LIMIT);
    const byCategory: Record<string, number> = {};
    for (const r of rows) byCategory[r.category] = (byCategory[r.category] ?? 0) + 1;
    return { total: rows.length, byCategory };
  },
});

export const create = mutation({
  args: {
    title: v.string(),
    content: v.string(),
    category: v.string(),
    isPasswordProtected: v.boolean(),
    passwordHash: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const user = await getAuthUser(ctx);
    return await ctx.db.insert("records", {
      userId: user._id,
      title: args.title,
      content: args.content,
      category: args.category,
      isPasswordProtected: args.isPasswordProtected,
      passwordHash: args.passwordHash,
      tags: args.tags,
      isPinned: false,
      updatedAt: new Date().toISOString(),
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("records"),
    title: v.optional(v.string()),
    content: v.optional(v.string()),
    category: v.optional(v.string()),
    isPasswordProtected: v.optional(v.boolean()),
    passwordHash: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    await getOwnedRecord(ctx, args.id);
    const { id, ...updates } = args;
    await ctx.db.patch(id, { ...updates, updatedAt: new Date().toISOString() });
    return null;
  },
});

export const togglePin = mutation({
  args: { id: v.id("records") },
  handler: async (ctx, args) => {
    const record = await getOwnedRecord(ctx, args.id);
    await ctx.db.patch(args.id, { isPinned: !record.isPinned });
    return null;
  },
});

export const remove = mutation({
  args: { id: v.id("records") },
  handler: async (ctx, args) => {
    await getOwnedRecord(ctx, args.id);
    await ctx.db.delete(args.id);
    return null;
  },
});
