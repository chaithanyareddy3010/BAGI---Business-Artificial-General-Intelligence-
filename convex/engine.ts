"use node";

import { v } from "convex/values";
import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { rulesProfile, heuristicScore, type NicheProfile } from "./lib/niche";
import { FETCHERS, type Platform, type RawPost } from "./lib/sources";
import { aiProfile, aiScore, aiWebPosts, hasAI } from "./lib/ai";

const LABEL: Record<Platform, string> = {
  reddit: "Reddit", hackernews: "Hacker News", bluesky: "Bluesky", freelancer: "Freelancer",
  mastodon: "Mastodon", remoteok: "RemoteOK", x: "X", web: "Open web",
};

/** One hunt run: understand the niche, read every chosen platform, keep posts by buyers, save the best. */
export const runHunt = internalAction({
  args: { huntId: v.id("hunts") },
  handler: async (ctx, { huntId }) => {
    if (!(await ctx.runMutation(internal.hunts.claim, { huntId }))) return;
    const hunt = await ctx.runQuery(internal.hunts.load, { huntId });
    if (!hunt) return;
    const report: { platform: string; fetched: number; kept: number; error?: string }[] = [];
    try {
      // 1. niche profile (once per hunt; kept so later runs are cheap)
      let profile: NicheProfile | undefined = hunt.profile;
      if (!profile) {
        await ctx.runMutation(internal.hunts.setPhase, { huntId, phase: "Understanding your niche" });
        profile = rulesProfile(hunt.prompt);
        if (hasAI()) {
          try {
            const ai = await aiProfile(hunt.prompt);
            if (ai.queries.length >= 3 && ai.keywords.length >= 3) profile = ai;
          } catch (e) {
            console.warn("aiProfile failed, using rules", e);
          }
        }
        await ctx.runMutation(internal.hunts.setPhase, { huntId, phase: "Searching platforms", profile });
      } else {
        await ctx.runMutation(internal.hunts.setPhase, { huntId, phase: "Searching platforms" });
      }

      // 2. fetch all platforms in parallel
      const since = Date.now() - hunt.windowHours * 3600_000;
      const per = Math.max(20, Math.min(100, hunt.maxPosts));
      const results = await Promise.all(
        hunt.platforms.map(async (p) => {
          try {
            const posts =
              p === "web"
                ? hasAI() ? await aiWebPosts(profile!, since, hunt.maxPosts) : Promise.reject(new Error("needs ANTHROPIC_API_KEY"))
                : await FETCHERS[p]({ profile: profile!, since, limit: per });
            return { p, posts: await posts, error: undefined as string | undefined };
          } catch (e: any) {
            return { p, posts: [] as RawPost[], error: String(e?.message || e).slice(0, 200) };
          }
        }),
      );

      // 3. dedupe, window, drop known posts, rule pre-filter
      const seen = new Set<string>();
      const fresh: (RawPost & { key: string })[] = [];
      for (const r of results) {
        for (const post of r.posts) {
          const key = `${post.platform}:${post.id}`.slice(0, 300);
          if (seen.has(key) || post.postedAt < since - 3600_000 || !post.url) continue;
          seen.add(key);
          fresh.push({ ...post, key });
        }
      }
      const known = new Set<string>();
      for (let i = 0; i < fresh.length; i += 200) {
        for (const k of await ctx.runQuery(internal.hunts.knownKeys, { huntId, keys: fresh.slice(i, i + 200).map((p) => p.key) })) known.add(k);
      }
      const windowMs = hunt.windowHours * 3600_000;
      const candidates = fresh
        .filter((p) => !known.has(p.key))
        .map((p) => ({ post: p, h: heuristicScore(`${p.title}\n${p.body}`, profile!, p.postedAt, windowMs) }))
        .filter((c) => c.h.score >= 15 || c.post.platform === "web" || c.post.platform === "freelancer")
        .sort((a, b) => b.h.score - a.h.score)
        .slice(0, Math.min(150, hunt.maxPosts * 3));

      // 4. AI judge (batches of 30, in parallel); rules if no key or the call fails
      await ctx.runMutation(internal.hunts.setPhase, { huntId, phase: `Scoring ${candidates.length} posts` });
      const scored = candidates.map((c) => ({ post: c.post, score: c.h.score, reason: c.h.reason, budget: c.post.budget }));
      if (hasAI() && scored.length) {
        const batches: number[][] = [];
        for (let i = 0; i < scored.length; i += 30) batches.push(scored.slice(i, i + 30).map((_, j) => i + j));
        await Promise.all(
          batches.map(async (idx) => {
            try {
              const m = await aiScore(profile!, idx.map((i) => scored[i].post));
              idx.forEach((gi, li) => {
                const r = m.get(li);
                if (r) {
                  scored[gi].score = r.score;
                  scored[gi].reason = r.reason;
                  if (r.budget) scored[gi].budget = scored[gi].budget || r.budget;
                }
              });
            } catch (e) {
              console.warn("aiScore batch failed, keeping rule scores", e);
            }
          }),
        );
      }
      const keep = scored
        .filter((s) => s.score >= hunt.minScore)
        .sort((a, b) => b.score - a.score || b.post.postedAt - a.post.postedAt)
        .slice(0, hunt.maxPosts);

      // 5. save
      await ctx.runMutation(internal.hunts.setPhase, { huntId, phase: "Saving leads" });
      for (let i = 0; i < keep.length; i += 50) {
        await ctx.runMutation(internal.hunts.saveLeads, {
          huntId,
          leads: keep.slice(i, i + 50).map((s) => ({
            platform: s.post.platform,
            key: s.post.key,
            url: s.post.url.slice(0, 600),
            title: (s.post.title || s.post.body.slice(0, 120) || "(untitled)").slice(0, 300),
            body: s.post.body.slice(0, 2500),
            author: s.post.author.slice(0, 120),
            authorUrl: s.post.authorUrl?.slice(0, 400),
            community: s.post.community?.slice(0, 120),
            postedAt: s.post.postedAt,
            score: Math.round(s.score),
            reason: s.reason.slice(0, 300),
            budget: s.budget?.slice(0, 60) || undefined,
          })),
        });
      }
      for (const r of results) {
        report.push({
          platform: LABEL[r.p],
          fetched: r.posts.length,
          kept: keep.filter((k) => k.post.platform === r.p).length,
          ...(r.error ? { error: r.error } : {}),
        });
      }
      const allFailed = results.every((r) => r.error);
      await ctx.runMutation(internal.hunts.finish, { huntId, report, error: allFailed ? "Every platform failed: see the source report" : undefined });
    } catch (e: any) {
      console.error("runHunt failed", e);
      await ctx.runMutation(internal.hunts.finish, { huntId, report, error: String(e?.message || e).slice(0, 300) });
    }
  },
});
