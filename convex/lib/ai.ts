// Claude: understands the niche, judges each post for buyer intent, and reads the open web for posts the
// key-free APIs can't reach. Every function here is optional: without ANTHROPIC_API_KEY the engine uses rules.

import Anthropic from "@anthropic-ai/sdk";
import type { NicheProfile } from "./niche";
import type { RawPost } from "./sources";

export const MODEL = process.env.BAGI_MODEL || "claude-opus-5-5";
export const hasAI = () => !!process.env.ANTHROPIC_API_KEY;

let _client: Anthropic | null = null;
const client = () => (_client ??= new Anthropic());

type Effort = "low" | "medium" | "high";

/** One Claude call. Server-side fallbacks are on, so a refusal is retried on another model by the API. */
async function ask(system: string, user: string, opts: { effort?: Effort; schema?: object; web?: number; maxTokens?: number } = {}) {
  const req: any = {
    model: MODEL,
    max_tokens: opts.maxTokens ?? 16000,
    system,
    messages: [{ role: "user", content: user }],
    output_config: { effort: opts.effort ?? "low", ...(opts.schema ? { format: { type: "json_schema", schema: opts.schema } } : {}) },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  };
  if (opts.web) req.tools = [{ type: "web_search_20260318", name: "web_search", max_uses: opts.web }];
  const res: any = await client().beta.messages.create(req);
  if (res.stop_reason === "refusal") throw new Error("AI declined this request");
  const text = (res.content || []).filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n");
  return text;
}

function parseJson<T>(text: string): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    const m = text.match(/[\[{][\s\S]*[\]}]/);
    if (!m) throw new Error("AI answer had no JSON");
    return JSON.parse(m[0]) as T;
  }
}

const strArr = { type: "array", items: { type: "string" } };

// ---- 1. niche ----------------------------------------------------------------------------------------------
const PROFILE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["role", "services", "keywords", "negative", "queries", "hashtags", "subreddits"],
  properties: { role: { type: "string" }, services: strArr, keywords: strArr, negative: strArr, queries: strArr, hashtags: strArr, subreddits: strArr },
};

const PROFILE_RULES = `You turn a business owner's one-line description of themselves into a lead-search profile.
The goal: find PUBLIC POSTS by people who want to BUY this person's service (clients), never posts by competitors.
Return JSON:
- role: short name of what they sell ("Architecture firm", "Full-stack developer").
- services: 4-8 concrete services they can be hired for.
- keywords: 10-20 lowercase words/phrases a buyer would use in a post (include synonyms and adjacent needs; for an
  architect: "architect", "house plans", "floor plan", "extension", "renovation design", "interior designer", "permit drawings").
- negative: 5-10 lowercase phrases that mark a SELLER or irrelevant post ("for hire", "my portfolio", "hiring a full-time" if they only do projects).
- queries: 8-12 short natural search phrases written the way a buyer posts ("looking for an architect", "need someone to design my house",
  "recommend an interior designer", "[hiring] full stack developer"). Plain text, no boolean operators, each under 8 words.
- hashtags: 4-6 hashtags without # (lowercase, single word) where requests show up.
- subreddits: 5-10 subreddit names without r/ where such buyers post.
Respect any location or budget in the description: put the place in 2-3 of the queries.`;

export async function aiProfile(prompt: string): Promise<NicheProfile> {
  const p = parseJson<Omit<NicheProfile, "source">>(await ask(PROFILE_RULES, prompt.slice(0, 1500), { schema: PROFILE_SCHEMA, maxTokens: 4000 }));
  const clean = (a: unknown, n: number) => (Array.isArray(a) ? a.map((s) => String(s).trim()).filter(Boolean).slice(0, n) : []);
  return {
    role: String(p.role || "").slice(0, 80) || "Service provider",
    services: clean(p.services, 10),
    keywords: clean(p.keywords, 25).map((s) => s.toLowerCase()),
    negative: clean(p.negative, 12).map((s) => s.toLowerCase()),
    queries: clean(p.queries, 12),
    hashtags: clean(p.hashtags, 6).map((s) => s.replace(/^#/, "").toLowerCase()),
    subreddits: clean(p.subreddits, 10).map((s) => s.replace(/^r\//i, "")),
    source: "ai",
  };
}

// ---- 2. judge ----------------------------------------------------------------------------------------------
const JUDGE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["results"],
  properties: {
    results: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["i", "score", "intent", "reason", "budget"],
        properties: {
          i: { type: "integer" },
          score: { type: "integer" },
          intent: { type: "string", enum: ["buyer", "seller", "other"] },
          reason: { type: "string" },
          budget: { type: "string" },
        },
      },
    },
  },
};

const JUDGE_RULES = `You score public posts as sales leads for one business. Be strict and honest.
score 0-100 = how likely the AUTHOR wants to hire / pay for what this business sells, right now.
- 80-100: explicitly asks to hire, get quotes, or find someone for this exact service.
- 50-79: clearly needs this service (asks for recommendations, describes the problem, has a budget) but less direct.
- 20-49: related discussion, maybe a future need.
- 0-19: seller/self-promotion ("for hire", portfolios), job seekers, news, jokes, or a different field.
intent: buyer | seller | other. reason: one short sentence, facts from the post (what they want, where, budget).
budget: stated budget or "" if none. Return every i.`;

export async function aiScore(profile: NicheProfile, posts: RawPost[]): Promise<Map<number, { score: number; reason: string; budget: string }>> {
  const brief = posts.map((p, i) => ({ i, platform: p.platform, where: p.community, title: p.title.slice(0, 200), text: p.body.slice(0, 900) }));
  const user = `Business: ${profile.role}. Sells: ${profile.services.join("; ")}.\n\nPosts:\n${JSON.stringify(brief)}`;
  const out = parseJson<{ results: { i: number; score: number; intent: string; reason: string; budget: string }[] }>(
    await ask(JUDGE_RULES, user, { schema: JUDGE_SCHEMA, maxTokens: 12000 }),
  );
  const m = new Map<number, { score: number; reason: string; budget: string }>();
  for (const r of out.results || []) {
    if (typeof r.i !== "number" || !posts[r.i]) continue;
    const score = r.intent === "seller" ? Math.min(r.score, 10) : Math.max(0, Math.min(100, Math.round(r.score)));
    m.set(r.i, { score, reason: String(r.reason || "").slice(0, 300), budget: String(r.budget || "").slice(0, 60) });
  }
  return m;
}

// ---- 3. open web (LinkedIn / forums / Facebook public posts) ------------------------------------------------
const WEB_RULES = `You find PUBLIC posts where someone asks to hire or find a provider for a service, for one business.
Use web search (LinkedIn posts, Indie Hackers, Quora, Facebook public groups, niche forums, local boards, Product Hunt,
Craigslist-style boards). Read results before keeping them. Keep only real requests by buyers, posted inside the window.
Never invent posts or URLs. Return ONLY JSON: {"posts":[{"url":"","title":"","text":"what they want, 1-3 sentences from the post",
"author":"","where":"site or group","posted":"YYYY-MM-DD","budget":""}]}`;

export async function aiWebPosts(profile: NicheProfile, since: number, limit: number): Promise<RawPost[]> {
  const days = Math.max(1, Math.round((Date.now() - since) / 86400000));
  const user = `Business: ${profile.role} (${profile.services.slice(0, 5).join(", ")}).
Window: posts from the last ${days} day(s); today is ${new Date().toISOString().slice(0, 10)}.
Search ideas: ${profile.queries.slice(0, 8).join(" | ")}. Up to ${Math.min(limit, 25)} posts.`;
  const text = await ask(WEB_RULES, user, { effort: "medium", web: 6 });
  const d = parseJson<{ posts: any[] }>(text);
  return (d.posts || [])
    .filter((p) => /^https?:\/\//.test(String(p.url || "")))
    .map((p): RawPost => ({
      platform: "web",
      id: String(p.url).replace(/[?#].*$/, ""),
      url: String(p.url),
      title: String(p.title || p.text || "").slice(0, 160),
      body: String(p.text || "").slice(0, 2000),
      author: String(p.author || ""),
      community: String(p.where || new URL(String(p.url)).host),
      postedAt: Date.parse(p.posted) || Date.now(),
      budget: p.budget ? String(p.budget).slice(0, 60) : undefined,
    }))
    .filter((p) => p.postedAt >= since - 86400000);
}
