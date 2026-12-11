// Post sources. Each returns raw posts from its platform since `since` (ms) for a niche profile.
// Public, key-free APIs first (Hacker News, Bluesky, Freelancer, Mastodon, RemoteOK); Reddit and X need a
// key (their own API, or Composio, the way THURSDAY reaches them). "web" uses Claude's web search to read
// public LinkedIn / forum / Facebook posts, like THURSDAY's social scout.

import type { NicheProfile } from "./niche";

export type Platform = "reddit" | "hackernews" | "bluesky" | "freelancer" | "mastodon" | "remoteok" | "x" | "web";

export type RawPost = {
  platform: Platform;
  id: string;
  url: string;
  title: string;
  body: string;
  author: string;
  authorUrl?: string;
  community?: string;
  postedAt: number;
  budget?: string;
};

export type FetchCtx = { profile: NicheProfile; since: number; limit: number };

const UA = "BAGI-LeadFinder/1.0 (+https://github.com/chaithanyareddy3010)";

async function getJson(url: string, init: RequestInit = {}, timeoutMs = 15000): Promise<any> {
  const r = await fetch(url, {
    ...init,
    headers: { "User-Agent": UA, Accept: "application/json", ...(init.headers || {}) },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!r.ok) throw new Error(`${new URL(url).host} ${r.status}`);
  return r.json();
}

const strip = (s: string) =>
  (s || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&").replace(/&gt;/g, ">").replace(/&lt;/g, "<")
    .replace(/\s+/g, " ")
    .trim();

const firstLine = (s: string, n = 140) => {
  const t = strip(s);
  const cut = t.split(/(?<=[.!?])\s/)[0] || t;
  return cut.length > n ? cut.slice(0, n - 1) + "…" : cut;
};

async function settleAll<T>(jobs: Promise<T[]>[]): Promise<T[]> {
  const res = await Promise.allSettled(jobs);
  const ok = res.filter((r): r is PromiseFulfilledResult<T[]> => r.status === "fulfilled").flatMap((r) => r.value);
  if (!ok.length) {
    const err = res.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
    if (err) throw err.reason;
  }
  return ok;
}

// ---- Hacker News (Algolia) ---------------------------------------------------------------------------------
export async function hackernews({ profile, since, limit }: FetchCtx): Promise<RawPost[]> {
  const s = Math.floor(since / 1000);
  const jobs = profile.queries.slice(0, 6).map(async (q) => {
    const d = await getJson(
      `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(q)}&tags=(story,comment)` +
        `&numericFilters=created_at_i>${s}&hitsPerPage=${Math.min(50, limit)}`,
    );
    return (d.hits || []).map((h: any): RawPost => {
      const body = strip(h.comment_text || h.story_text || "");
      return {
        platform: "hackernews",
        id: String(h.objectID),
        url: `https://news.ycombinator.com/item?id=${h.objectID}`,
        title: h.title || h.story_title ? strip(h.title || `Re: ${h.story_title}`) : firstLine(body),
        body,
        author: h.author || "",
        authorUrl: h.author ? `https://news.ycombinator.com/user?id=${h.author}` : undefined,
        community: "Hacker News",
        postedAt: (h.created_at_i || 0) * 1000,
      };
    });
  });
  return settleAll(jobs);
}

// ---- Bluesky (public AppView search) -----------------------------------------------------------------------
export async function bluesky({ profile, since, limit }: FetchCtx): Promise<RawPost[]> {
  const jobs = profile.queries.slice(0, 6).map(async (q) => {
    const d = await getJson(
      `https://api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=${encodeURIComponent(q)}&sort=latest` +
        `&since=${new Date(since).toISOString()}&limit=${Math.min(50, limit)}`,
    );
    return (d.posts || []).map((p: any): RawPost => {
      const rkey = String(p.uri).split("/").pop();
      const handle = p.author?.handle || "";
      const text = strip(p.record?.text || "");
      return {
        platform: "bluesky",
        id: String(p.uri),
        url: `https://bsky.app/profile/${handle}/post/${rkey}`,
        title: firstLine(text),
        body: text,
        author: p.author?.displayName || handle,
        authorUrl: `https://bsky.app/profile/${handle}`,
        community: "Bluesky",
        postedAt: Date.parse(p.record?.createdAt || p.indexedAt) || Date.now(),
      };
    });
  });
  return settleAll(jobs);
}

// ---- Freelancer.com (public projects API) ------------------------------------------------------------------
export async function freelancer({ profile, since, limit }: FetchCtx): Promise<RawPost[]> {
  const words = profile.keywords.filter((k) => k.split(" ").length <= 3).slice(0, 4);
  const jobs = (words.length ? words : [profile.role]).map(async (q) => {
    const d = await getJson(
      `https://www.freelancer.com/api/projects/0.1/projects/active/?query=${encodeURIComponent(q)}` +
        `&limit=${Math.min(50, limit)}&full_description=true&from_time=${Math.floor(since / 1000)}&sort_field=time_updated`,
    );
    return (d.result?.projects || []).map((p: any): RawPost => {
      const cur = p.currency?.code || "USD";
      const b = p.budget || {};
      return {
        platform: "freelancer",
        id: String(p.id),
        url: `https://www.freelancer.com/projects/${p.seo_url || p.id}`,
        title: strip(p.title),
        body: strip(p.description || p.preview_description || ""),
        author: "Freelancer.com client",
        community: "Freelancer.com",
        postedAt: (p.time_submitted || p.submitdate || 0) * 1000,
        budget: b.minimum ? `${cur} ${b.minimum}${b.maximum ? `–${b.maximum}` : "+"}${p.type === "hourly" ? "/hr" : ""}` : undefined,
      };
    });
  });
  return settleAll(jobs);
}

// ---- Mastodon (public hashtag timelines) -------------------------------------------------------------------
export async function mastodon({ profile, since, limit }: FetchCtx): Promise<RawPost[]> {
  const host = process.env.MASTODON_INSTANCE || "mastodon.social";
  const jobs = profile.hashtags.slice(0, 5).map(async (tag) => {
    const d = await getJson(`https://${host}/api/v1/timelines/tag/${encodeURIComponent(tag)}?limit=${Math.min(40, limit)}`);
    return (d || [])
      .map((s: any): RawPost => {
        const text = strip(s.content || "");
        return {
          platform: "mastodon",
          id: String(s.uri || s.id),
          url: s.url || s.uri,
          title: firstLine(text),
          body: text,
          author: s.account?.display_name || s.account?.acct || "",
          authorUrl: s.account?.url,
          community: `#${tag}`,
          postedAt: Date.parse(s.created_at) || Date.now(),
        };
      })
      .filter((p: RawPost) => p.postedAt >= since);
  });
  return settleAll(jobs);
}

// ---- RemoteOK (remote job posts; mostly tech) --------------------------------------------------------------
export async function remoteok({ profile, since }: FetchCtx): Promise<RawPost[]> {
  const heads = profile.keywords.slice(0, 12);
  const d = await getJson("https://remoteok.com/api");
  return (Array.isArray(d) ? d.slice(1) : [])
    .map((j: any): RawPost => ({
      platform: "remoteok",
      id: String(j.id),
      url: j.url || `https://remoteok.com/remote-jobs/${j.id}`,
      title: strip(`${j.position || ""} at ${j.company || ""}`),
      body: strip(`${(j.tags || []).join(", ")}. ${j.description || ""}`).slice(0, 3000),
      author: j.company || "",
      community: "RemoteOK",
      postedAt: (j.epoch || 0) * 1000,
      budget: j.salary_min ? `USD ${j.salary_min}–${j.salary_max || "?"}/yr` : undefined,
    }))
    .filter((p: RawPost) => p.postedAt >= since && heads.some((k) => p.title.toLowerCase().includes(k) || p.body.slice(0, 300).toLowerCase().includes(k)));
}

// ---- Composio (Reddit / X through a connected account) -----------------------------------------------------
async function composio(slug: string, args: Record<string, unknown>): Promise<any> {
  const key = process.env.COMPOSIO_API_KEY;
  if (!key) throw new Error("not connected: set COMPOSIO_API_KEY");
  const r = await fetch(`https://backend.composio.dev/api/v3/tools/execute/${slug}`, {
    method: "POST",
    headers: { "x-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: process.env.COMPOSIO_USER_ID || "default", arguments: args }),
    signal: AbortSignal.timeout(30000),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok || body.successful === false) throw new Error(`Composio ${slug}: ${String(body.error?.message || body.error || r.status).slice(0, 160)}`);
  return body.data;
}

// ---- Reddit ------------------------------------------------------------------------------------------------
let redditToken: { token: string; exp: number } | null = null;
async function redditAuth(): Promise<string | null> {
  const id = process.env.REDDIT_CLIENT_ID, secret = process.env.REDDIT_CLIENT_SECRET;
  if (!id || !secret) return null;
  if (redditToken && redditToken.exp > Date.now() + 60_000) return redditToken.token;
  const r = await fetch("https://www.reddit.com/api/v1/access_token", {
    method: "POST",
    headers: { Authorization: "Basic " + btoa(`${id}:${secret}`), "Content-Type": "application/x-www-form-urlencoded", "User-Agent": UA },
    body: "grant_type=client_credentials",
  });
  if (!r.ok) throw new Error(`reddit auth ${r.status}`);
  const d = await r.json();
  redditToken = { token: d.access_token, exp: Date.now() + d.expires_in * 1000 };
  return redditToken.token;
}

const redditPost = (c: any): RawPost => ({
  platform: "reddit",
  id: String(c.name || c.id),
  url: c.permalink ? `https://www.reddit.com${c.permalink}` : c.url,
  title: strip(c.title || ""),
  body: strip(c.selftext || "").slice(0, 4000),
  author: c.author ? `u/${c.author}` : "",
  authorUrl: c.author ? `https://www.reddit.com/user/${c.author}` : undefined,
  community: c.subreddit_name_prefixed || (c.subreddit ? `r/${c.subreddit}` : "Reddit"),
  postedAt: (c.created_utc || 0) * 1000,
});

export async function reddit({ profile, since, limit }: FetchCtx): Promise<RawPost[]> {
  const days = (Date.now() - since) / 86400000;
  const t = days <= 1 ? "day" : days <= 7 ? "week" : days <= 31 ? "month" : "year";
  const token = await redditAuth();
  const queries = profile.queries.slice(0, 5);
  if (token || !process.env.COMPOSIO_API_KEY) {
    const base = token ? "https://oauth.reddit.com" : "https://www.reddit.com";
    const jobs = queries.map(async (q) => {
      const d = await getJson(`${base}/search${token ? "" : ".json"}?q=${encodeURIComponent(q)}&sort=new&t=${t}&limit=${Math.min(50, limit)}&raw_json=1`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      return (d.data?.children || []).map((c: any) => redditPost(c.data)).filter((p: RawPost) => p.postedAt >= since);
    });
    try {
      return await settleAll(jobs);
    } catch (e) {
      if (token) throw e;
      throw new Error("Reddit blocks anonymous server requests: add REDDIT_CLIENT_ID/SECRET or COMPOSIO_API_KEY");
    }
  }
  const jobs = queries.map(async (q) => {
    const d = await composio("REDDIT_SEARCH_ACROSS_SUBREDDITS", { search_query: q, sort: "new", limit: Math.min(50, limit) });
    const kids = d?.search_results?.data?.children || d?.data?.children || d?.children || [];
    return kids.map((c: any) => redditPost(c.data || c)).filter((p: RawPost) => p.postedAt >= since);
  });
  return settleAll(jobs);
}

// ---- X / Twitter -------------------------------------------------------------------------------------------
const xPost = (t: any, users: Record<string, any>): RawPost => {
  const u = users[t.author_id] || {};
  return {
    platform: "x",
    id: String(t.id),
    url: `https://x.com/${u.username || "i"}/status/${t.id}`,
    title: firstLine(t.text || ""),
    body: strip(t.text || ""),
    author: u.name || u.username || "",
    authorUrl: u.username ? `https://x.com/${u.username}` : undefined,
    community: "X",
    postedAt: Date.parse(t.created_at) || Date.now(),
  };
};

export async function x({ profile, since, limit }: FetchCtx): Promise<RawPost[]> {
  // X recent search only covers 7 days
  const start = new Date(Math.max(since, Date.now() - 6.9 * 86400000)).toISOString();
  const q = `(${profile.queries.slice(0, 4).map((s) => `"${s}"`).join(" OR ")}) -is:retweet lang:en`;
  const max = Math.max(10, Math.min(100, limit));
  let d: any;
  if (process.env.X_BEARER_TOKEN) {
    d = await getJson(
      `https://api.x.com/2/tweets/search/recent?query=${encodeURIComponent(q)}&max_results=${max}&start_time=${start}` +
        `&tweet.fields=created_at,author_id&expansions=author_id&user.fields=username,name`,
      { headers: { Authorization: `Bearer ${process.env.X_BEARER_TOKEN}` } },
    );
  } else if (process.env.COMPOSIO_API_KEY) {
    d = await composio("TWITTER_RECENT_SEARCH", {
      query: q, max_results: max, start_time: start,
      tweet__fields: ["created_at", "author_id"], expansions: ["author_id"], user__fields: ["username", "name"],
    });
  } else {
    throw new Error("not connected: set X_BEARER_TOKEN or COMPOSIO_API_KEY");
  }
  const users = Object.fromEntries((d?.includes?.users || []).map((u: any) => [u.id, u]));
  return (d?.data || []).map((t: any) => xPost(t, users));
}

export const FETCHERS: Record<Exclude<Platform, "web">, (c: FetchCtx) => Promise<RawPost[]>> = {
  hackernews, bluesky, freelancer, mastodon, remoteok, reddit, x,
};
