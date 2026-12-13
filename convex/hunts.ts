import { v, ConvexError } from "convex/values";
import { mutation, query, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import { platform, nicheProfile } from "./schema";
import type { Doc, Id } from "./_generated/dataModel";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import { ACCESS_MESSAGE, freeLeft, hasAccess, optionalUser, requireUser } from "./users";

// Every hunt belongs to a signed-in account. The owner is derived on the server from the session, never sent by the browser.
const MAX_HUNTS = 25;
const MIN_MANUAL_GAP_MS = 60_000;

async function own(ctx: QueryCtx | MutationCtx, id: Id<"hunts">) {
  const me = await requireUser(ctx);
  const h = await ctx.db.get(id);
  if (!h || h.ownerKey !== me.owner) throw new ConvexError("Hunt not found");
  return { hunt: h, ...me };
}

const settings = {
  platforms: v.array(platform),
  windowHours: v.number(),
  maxPosts: v.number(),
  minScore: v.number(),
  autoRefreshHours: v.number(),
};

function clampSettings(s: { platforms: Doc<"hunts">["platforms"]; windowHours: number; maxPosts: number; minScore: number; autoRefreshHours: number }) {
  if (!s.platforms.length) throw new ConvexError("Pick at least one platform");
  return {
    platforms: [...new Set(s.platforms)],
    windowHours: Math.max(1, Math.min(24 * 90, Math.round(s.windowHours))),
    maxPosts: Math.max(5, Math.min(200, Math.round(s.maxPosts))),
    minScore: Math.max(0, Math.min(95, Math.round(s.minScore))),
    autoRefreshHours: [0, 1, 3, 6, 12, 24].includes(s.autoRefreshHours) ? s.autoRefreshHours : 0,
  };
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const me = await optionalUser(ctx);
    if (!me) return [];
    const hs = await ctx.db.query("hunts").withIndex("by_owner", (q) => q.eq("ownerKey", me.owner)).collect();
    return hs.sort((a, b) => b._creationTime - a._creationTime);
  },
});

export const get = query({
  args: { id: v.id("hunts") },
  handler: async (ctx, { id }) => {
    try {
      return (await own(ctx, id)).hunt;
    } catch {
      return null;
    }
  },
});

export const create = mutation({
  args: { prompt: v.string(), ...settings },
  handler: async (ctx, a) => {
    const { user, owner } = await requireUser(ctx);
    if (freeLeft(user) <= 0) throw new ConvexError(ACCESS_MESSAGE);
    const prompt = a.prompt.trim().replace(/\s+/g, " ");
    if (prompt.length < 3) throw new ConvexError("Tell BAGI what you do, e.g. “I am an architecture firm in Pune”");
    if (prompt.length > 600) throw new ConvexError("Keep the description under 600 characters");
    const existing = await ctx.db.query("hunts").withIndex("by_owner", (q) => q.eq("ownerKey", owner)).collect();
    if (existing.length >= MAX_HUNTS) throw new ConvexError(`Up to ${MAX_HUNTS} hunts per account: delete one first`);
    const s = clampSettings(a);
    // The free hunt runs once; scheduled re-runs are part of full access.
    if (!hasAccess(user)) {
      s.autoRefreshHours = 0;
      await ctx.db.patch(user._id, { freeRunsUsed: (user.freeRunsUsed ?? 0) + 1 });
    }
    const id = await ctx.db.insert("hunts", {
      ownerKey: owner,
      prompt,
      title: prompt.replace(/^(i am|i'm|we are|we're)\s+(an?\s+)?/i, "").slice(0, 60),
      ...s,
      status: "queued",
      phase: "Queued",
      leadCount: 0,
      newCount: 0,
    });
    await ctx.scheduler.runAfter(0, internal.engine.runHunt, { huntId: id });
    return id;
  },
});

export const updateSettings = mutation({
  args: { id: v.id("hunts"), ...settings },
  handler: async (ctx, a) => {
    const { hunt: h, user } = await own(ctx, a.id);
    const s = clampSettings(a);
    if (!hasAccess(user)) s.autoRefreshHours = 0;
    await ctx.db.patch(h._id, {
      ...s,
      nextRunAt: s.autoRefreshHours ? (h.lastRunAt ?? Date.now()) + s.autoRefreshHours * 3600_000 : undefined,
    });
  },
});

export const runNow = mutation({
  args: { id: v.id("hunts") },
  handler: async (ctx, { id }) => {
    const { hunt: h, user } = await own(ctx, id);
    if (!hasAccess(user)) throw new ConvexError(ACCESS_MESSAGE);
    if (h.status === "running" || h.status === "queued") return;
    if (h.lastRunAt && Date.now() - h.lastRunAt < MIN_MANUAL_GAP_MS) throw new ConvexError("Just ran: try again in a minute");
    await ctx.db.patch(id, { status: "queued", phase: "Queued", lastError: undefined });
    await ctx.scheduler.runAfter(0, internal.engine.runHunt, { huntId: id });
  },
});

export const remove = mutation({
  args: { id: v.id("hunts") },
  handler: async (ctx, { id }) => {
    await own(ctx, id);
    // delete leads in pages; a follow-up job finishes very large hunts
    const leads = await ctx.db.query("leads").withIndex("by_hunt_posted", (q) => q.eq("huntId", id)).take(4000);
    for (const l of leads) await ctx.db.delete(l._id);
    if (leads.length === 4000) await ctx.scheduler.runAfter(0, internal.hunts.purgeLeads, { huntId: id });
    await ctx.db.delete(id);
  },
});

export const markSeen = mutation({
  args: { id: v.id("hunts") },
  handler: async (ctx, { id }) => {
    const { hunt: h } = await own(ctx, id);
    if (h.newCount) await ctx.db.patch(id, { newCount: 0 });
  },
});

// ---- internal (engine) ---------------------------------------------------------------------------------------

export const purgeLeads = internalMutation({
  args: { huntId: v.id("hunts") },
  handler: async (ctx, { huntId }) => {
    const leads = await ctx.db.query("leads").withIndex("by_hunt_posted", (q) => q.eq("huntId", huntId)).take(4000);
    for (const l of leads) await ctx.db.delete(l._id);
    if (leads.length === 4000) await ctx.scheduler.runAfter(0, internal.hunts.purgeLeads, { huntId });
  },
});

export const load = internalQuery({
  args: { huntId: v.id("hunts") },
  handler: async (ctx, { huntId }) => ctx.db.get(huntId),
});

export const knownKeys = internalQuery({
  args: { huntId: v.id("hunts"), keys: v.array(v.string()) },
  handler: async (ctx, { huntId, keys }) => {
    const out: string[] = [];
    for (const key of keys) {
      const hit = await ctx.db.query("leads").withIndex("by_hunt_key", (q) => q.eq("huntId", huntId).eq("key", key)).first();
      if (hit) out.push(key);
    }
    return out;
  },
});

/** Claims the hunt for one run; false if another run holds it (a stuck run is taken over after 15 min). */
export const claim = internalMutation({
  args: { huntId: v.id("hunts") },
  handler: async (ctx, { huntId }) => {
    const h = await ctx.db.get(huntId);
    if (!h) return false;
    if (h.status === "running" && h.lastRunAt && Date.now() - h.lastRunAt < 15 * 60_000) return false;
    await ctx.db.patch(huntId, { status: "running", phase: "Starting", lastRunAt: Date.now(), lastError: undefined });
    return true;
  },
});

export const setPhase = internalMutation({
  args: { huntId: v.id("hunts"), phase: v.string(), profile: v.optional(nicheProfile) },
  handler: async (ctx, { huntId, phase, profile }) => {
    if (!(await ctx.db.get(huntId))) return;
    await ctx.db.patch(huntId, { phase, ...(profile ? { profile } : {}) });
  },
});

const leadIn = v.object({
  platform,
  key: v.string(),
  url: v.string(),
  title: v.string(),
  body: v.string(),
  author: v.string(),
  authorUrl: v.optional(v.string()),
  community: v.optional(v.string()),
  postedAt: v.number(),
  score: v.number(),
  reason: v.string(),
  budget: v.optional(v.string()),
});

export const saveLeads = internalMutation({
  args: { huntId: v.id("hunts"), leads: v.array(leadIn) },
  handler: async (ctx, { huntId, leads }) => {
    const h = await ctx.db.get(huntId);
    if (!h) return 0;
    let added = 0;
    for (const l of leads) {
      const dup = await ctx.db.query("leads").withIndex("by_hunt_key", (q) => q.eq("huntId", huntId).eq("key", l.key)).first();
      if (dup) continue;
      await ctx.db.insert("leads", { ...l, huntId, ownerKey: h.ownerKey, status: "new", foundAt: Date.now() });
      added++;
    }
    await ctx.db.patch(huntId, { leadCount: h.leadCount + added, newCount: h.newCount + added });
    return added;
  },
});

export const finish = internalMutation({
  args: {
    huntId: v.id("hunts"),
    error: v.optional(v.string()),
    report: v.array(v.object({ platform: v.string(), fetched: v.number(), kept: v.number(), error: v.optional(v.string()) })),
  },
  handler: async (ctx, { huntId, error, report }) => {
    const h = await ctx.db.get(huntId);
    if (!h) return;
    await ctx.db.patch(huntId, {
      status: error ? "error" : "idle",
      phase: undefined,
      lastError: error,
      lastReport: report,
      nextRunAt: h.autoRefreshHours ? Date.now() + h.autoRefreshHours * 3600_000 : undefined,
    });
  },
});

/** Cron: start every auto-refresh hunt that is due. */
export const dispatchDue = internalMutation({
  args: {},
  handler: async (ctx) => {
    const due = await ctx.db.query("hunts").withIndex("by_next_run", (q) => q.gt("nextRunAt", 0).lte("nextRunAt", Date.now())).take(50);
    for (const h of due) {
      if (h.status === "running" || h.status === "queued" || !h.autoRefreshHours) continue;
      // Only accounts with full access keep hunting on a schedule (this also retires old anonymous workspaces).
      const userId = h.ownerKey.startsWith("u:") ? ctx.db.normalizeId("users", h.ownerKey.slice(2)) : null;
      const user = userId && (await ctx.db.get(userId));
      if (!user || !hasAccess(user)) {
        await ctx.db.patch(h._id, { nextRunAt: undefined });
        continue;
      }
      await ctx.db.patch(h._id, { status: "queued", phase: "Queued (auto)", nextRunAt: undefined });
      await ctx.scheduler.runAfter(0, internal.engine.runHunt, { huntId: h._id });
    }
  },
});
