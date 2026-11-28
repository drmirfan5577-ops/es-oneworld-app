import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    avatar: v.optional(v.string()),
    isAdmin: v.optional(v.boolean()),
    theme: v.optional(v.string()), // "light" | "dark" | "system"
    language: v.optional(v.string()), // "en" | "ur"
  }).index("by_token", ["tokenIdentifier"]),

  // Login activity (one row per signed-in browser session)
  loginActivity: defineTable({
    userId: v.id("users"),
    device: v.string(),
    loggedInAt: v.string(), // ISO 8601 UTC
  }).index("by_user_and_loggedInAt", ["userId", "loggedInAt"]),

  // AI chat usage per user per UTC day (for rate limiting)
  chatUsage: defineTable({
    userId: v.id("users"),
    day: v.string(), // YYYY-MM-DD (UTC)
    count: v.number(),
  }).index("by_user_and_day", ["userId", "day"]),

  // AI Chat
  chatSessions: defineTable({
    userId: v.id("users"),
    title: v.string(),
    lastMessage: v.optional(v.string()),
  }).index("by_user", ["userId"]),

  chatMessages: defineTable({
    sessionId: v.id("chatSessions"),
    userId: v.id("users"),
    role: v.union(v.literal("user"), v.literal("assistant")),
    content: v.string(),
  }).index("by_session", ["sessionId"]),

  // Record Keeper
  records: defineTable({
    userId: v.id("users"),
    title: v.string(),
    content: v.string(),
    category: v.string(), // "personal" | "medical" | "legal" | "financial" | "other"
    isPasswordProtected: v.boolean(),
    passwordHash: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
    isPinned: v.optional(v.boolean()),
    updatedAt: v.optional(v.string()), // ISO timestamp of last content edit
  })
    .index("by_user", ["userId"])
    .index("by_user_category", ["userId", "category"])
    .searchIndex("search_title", { searchField: "title", filterFields: ["userId"] })
    .searchIndex("search_content", { searchField: "content", filterFields: ["userId"] }),

  // Task Manager
  tasks: defineTable({
    userId: v.id("users"),
    title: v.string(),
    description: v.optional(v.string()),
    priority: v.union(v.literal("low"), v.literal("medium"), v.literal("high"), v.literal("urgent")),
    status: v.union(v.literal("pending"), v.literal("in_progress"), v.literal("completed")),
    dueDate: v.optional(v.string()),
    isPinned: v.boolean(), // show on main display
    isPasswordProtected: v.boolean(),
    passwordHash: v.optional(v.string()),
  }).index("by_user", ["userId"]).index("by_user_pinned", ["userId", "isPinned"]),

  // Admin - Custom Sections
  customSections: defineTable({
    userId: v.id("users"),
    name: v.string(),
    icon: v.string(),
    color: v.optional(v.string()),
    order: v.number(),
    isVisible: v.boolean(),
  }).index("by_user", ["userId"]).index("by_user_order", ["userId", "order"]),

  // Legal Documents
  legalDocs: defineTable({
    type: v.string(), // "privacy_policy" | "disclaimer" | "copyright" | "terms"
    title: v.string(),
    content: v.string(),
    version: v.string(),
    effectiveDate: v.string(),
  }).index("by_type", ["type"]),

  // App Settings (admin)
  appSettings: defineTable({
    key: v.string(),
    value: v.string(),
    updatedBy: v.optional(v.id("users")),
  }).index("by_key", ["key"]),

  // Browser Profiles
  browserProfiles: defineTable({
    userId: v.id("users"),
    name: v.string(),
    color: v.string(),
    isActive: v.boolean(),
  }).index("by_user", ["userId"]),

  // Browser Bookmarks
  browserBookmarks: defineTable({
    userId: v.id("users"),
    title: v.string(),
    url: v.string(),
    favicon: v.optional(v.string()),
  }).index("by_user", ["userId"]),
});
