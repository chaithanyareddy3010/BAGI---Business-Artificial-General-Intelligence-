import { v, ConvexError } from "convex/values";
import { mutation, query } from "./_generated/server";
import { leadStatus, platform } from "./schema";
import { optionalUser, requireUser } from "./users";

export const list = query({
  args: {
    huntId: v.id("hunts"),
    sort: v.union(v.literal("score"), v.literal("recent")),
    platforms: v.optional(v.array(platform)),
    statuses: v.optional(v.array(leadStatus)),
    minScore: v.optional(v.number()),
    search: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, a) => {
    const me = await optionalUser(ctx);
    const h = await ctx.db.get(a.huntId);
    if (!me || !h || h.ownerKey !== me.owner) return [];
    const base =
      a.sort === "score"
        ? ctx.db.query("leads").withIndex("by_hunt_score", (q) => q.eq("huntId", a.huntId)).order("desc")
        : ctx.db.query("leads").withIndex("by_hunt_posted", (q) => q.eq("huntId", a.huntId)).order("desc");
    const rows = await base.take(2000);
    const s = a.search?.trim().toLowerCase();
    const statuses = a.statuses?.length ? a.statuses : ["new", "saved", "contacted", "won"];
    return rows
      .filter(
        (l) =>
          statuses.includes(l.status) &&
          (!a.platforms?.length || a.platforms.includes(l.platform)) &&
          l.score >= (a.minScore ?? 0) &&
          (!s || `${l.title} ${l.body} ${l.author} ${l.community}`.toLowerCase().includes(s)),
      )
      .slice(0, Math.min(a.limit ?? 300, 500));
  },
});

export const stats = query({
  args: { huntId: v.id("hunts") },
  handler: async (ctx, { huntId }) => {
    const me = await optionalUser(ctx);
    const h = await ctx.db.get(huntId);
    if (!me || !h || h.ownerKey !== me.owner) return null;
    const rows = await ctx.db.query("leads").withIndex("by_hunt_posted", (q) => q.eq("huntId", huntId)).take(4000);
    const byPlatform: Record<string, number> = {};
    const byStatus: Record<string, number> = {};
    let hot = 0;
    for (const l of rows) {
      byPlatform[l.platform] = (byPlatform[l.platform] || 0) + 1;
      byStatus[l.status] = (byStatus[l.status] || 0) + 1;
      if (l.score >= 75 && l.status !== "dismissed") hot++;
    }
    return { total: rows.length, hot, byPlatform, byStatus };
  },
});

export const setStatus = mutation({
  args: { id: v.id("leads"), status: leadStatus },
  handler: async (ctx, { id, status }) => {
    const { owner } = await requireUser(ctx);
    const l = await ctx.db.get(id);
    if (!l || l.ownerKey !== owner) throw new ConvexError("Lead not found");
    await ctx.db.patch(id, { status });
  },
});
