"use node";
import { v } from "convex/values";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import OpenAI from "openai";

export const sendMessage = action({
  args: {
    messages: v.array(
      v.object({
        role: v.union(v.literal("user"), v.literal("assistant"), v.literal("system")),
        content: v.string(),
      })
    ),
  },
  handler: async (ctx, args): Promise<string> => {
    // Enforces sign-in, lockdown, and the daily message limit server-side
    await ctx.runMutation(internal.security.consumeChatQuota, {});

    const openai = new OpenAI({
      baseURL: "https://ai-gateway.hercules.app/v1",
      apiKey: process.env.HERCULES_API_KEY,
    });

    const response = await openai.chat.completions.create({
      model: "openai/gpt-6-luna",
      messages: [
        {
          role: "system",
          content: `You are E.S Bubblo Assistant - a helpful, smart, and friendly AI assistant. You help users with any questions, tasks, and provide real-time assistance. You can respond in both English and Urdu based on the user's language. Be concise, accurate, and supportive.`,
        },
        ...args.messages,
      ],
    });

    return response.choices[0]?.message?.content ?? "Sorry, I could not generate a response.";
  },
});
