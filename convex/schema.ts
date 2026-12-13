import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const platform = v.union(
  v.literal("reddit"),
  v.literal("hackernews"),
  v.literal("bluesky"),
  v.literal("freelancer"),
  v.literal("mastodon"),
  v.literal("remoteok"),
  v.literal("x"),
  v.literal("web"),
);

export const leadStatus = v.union(
  v.literal("new"),
  v.literal("saved"),
  v.literal("contacted"),
  v.literal("won"),
  v.literal("dismissed"),
);

export const nicheProfile = v.object({
  role: v.string(),
  services: v.array(v.string()),
  keywords: v.array(v.string()),
  negative: v.array(v.string()),
  queries: v.array(v.string()),
  hashtags: v.array(v.string()),
  subreddits: v.array(v.string()),
  source: v.union(v.literal("ai"), v.literal("rules")),
});

const sourceReport = v.object({
  platform: v.string(),
  fetched: v.number(),
  kept: v.number(),
  error: v.optional(v.string()),
});

export default defineSchema({
  // One row per account (Convex Auth keeps the sign-in name and password hash in its own components).
  users: defineTable({
    approved: v.optional(v.boolean()), // full access, granted by the admin (see convex/access.ts)
    approvedAt: v.optional(v.number()),
    freeRunsUsed: v.optional(v.number()), // hunts started on the free plan
  }),

  hunts: defineTable({
    ownerKey: v.string(), // "u:<userId>" for accounts; older anonymous workspaces kept a random browser key
    prompt: v.string(),
    title: v.string(),
    profile: v.optional(nicheProfile),
    platforms: v.array(platform),
    windowHours: v.number(),
    maxPosts: v.number(),
    minScore: v.number(),
    autoRefreshHours: v.number(), // 0 = manual only
    status: v.union(v.literal("idle"), v.literal("queued"), v.literal("running"), v.literal("error")),
    phase: v.optional(v.string()),
    lastRunAt: v.optional(v.number()),
    nextRunAt: v.optional(v.number()),
    lastError: v.optional(v.string()),
    lastReport: v.optional(v.array(sourceReport)),
    leadCount: v.number(),
    newCount: v.number(),
  })
    .index("by_owner", ["ownerKey"])
    .index("by_next_run", ["nextRunAt"]),

  leads: defineTable({
    huntId: v.id("hunts"),
    ownerKey: v.string(),
    platform,
    key: v.string(), // platform:externalId, dedupe
    url: v.string(),
    title: v.string(),
    body: v.string(),
    author: v.string(),
    authorUrl: v.optional(v.string()),
    community: v.optional(v.string()),
    postedAt: v.number(),
    score: v.number(), // 0-100 buyer-intent x niche-fit
    reason: v.string(),
    budget: v.optional(v.string()),
    status: leadStatus,
    foundAt: v.number(),
  })
    .index("by_hunt_key", ["huntId", "key"])
    .index("by_hunt_posted", ["huntId", "postedAt"])
    .index("by_hunt_score", ["huntId", "score"]),
});
