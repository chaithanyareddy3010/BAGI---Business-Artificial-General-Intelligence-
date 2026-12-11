// Rule-based niche understanding. Used when no ANTHROPIC_API_KEY is set, and as a safety net
// when the AI answer is unusable. Claude does the same job better (see engine.ts).

export type NicheProfile = {
  role: string;
  services: string[];
  keywords: string[];
  negative: string[];
  queries: string[];
  hashtags: string[];
  subreddits: string[];
  source: "ai" | "rules";
};

type Niche = { match: RegExp; role: string; nouns: string[]; services: string[]; subreddits: string[]; tags: string[]; not?: string[] };

const NICHES: Niche[] = [
  { match: /architect(ure|ural)?\b(?!.*(software|solution|cloud|data))/i, role: "Architecture firm",
    nouns: ["architect", "architectural firm", "house plans", "building design", "home renovation design"],
    services: ["residential architecture", "commercial architecture", "renovation design", "building permits drawings"],
    subreddits: ["architecture", "HomeImprovement", "RealEstate", "homebuilding", "Renovations"], tags: ["architect", "architecture"],
    not: ["software architect", "solutions architect", "solution architect", "cloud architect", "data architect", "ai architect",
      "ml architect", "enterprise architect", "security architect", "systems architect", "architecture of", "microservice", "kubernetes"] },
  { match: /interior/i, role: "Interior designer",
    nouns: ["interior designer", "interior design", "home decor designer", "space planning"],
    services: ["interior design", "space planning", "home staging", "office fit-out"],
    subreddits: ["InteriorDesign", "HomeDecorating", "malelivingspace"], tags: ["interiordesign"] },
  { match: /full.?stack|web dev|developer|software|programmer|engineer|saas|mvp/i, role: "Software developer",
    nouns: ["developer", "web developer", "full stack developer", "app developer", "software engineer", "MVP"],
    services: ["web app development", "MVP build", "SaaS development", "API integration"],
    subreddits: ["forhire", "slavelabour", "startups", "SaaS", "Entrepreneur", "webdev", "cofounder"], tags: ["hiring", "freelance", "webdev"] },
  { match: /mobile|ios|android|flutter|react native/i, role: "Mobile app developer",
    nouns: ["app developer", "mobile app", "iOS developer", "Android developer", "Flutter developer"],
    services: ["mobile app development", "app MVP", "app redesign"],
    subreddits: ["forhire", "startups", "AppIdeas", "Entrepreneur"], tags: ["hiring", "appdev"] },
  { match: /design(er)?\b|ui|ux|graphic|logo|brand/i, role: "Designer",
    nouns: ["designer", "logo designer", "UI designer", "UX designer", "graphic designer", "brand identity"],
    services: ["logo design", "brand identity", "UI/UX design", "pitch deck design"],
    subreddits: ["forhire", "DesignJobs", "HungryArtists", "startups"], tags: ["design", "hiring"] },
  { match: /market|seo|ads|ppc|growth|social media/i, role: "Marketing agency",
    nouns: ["marketer", "SEO expert", "marketing agency", "social media manager", "Google Ads expert", "growth marketer"],
    services: ["SEO", "paid ads", "social media management", "content marketing"],
    subreddits: ["forhire", "smallbusiness", "Entrepreneur", "marketing", "SEO"], tags: ["marketing", "hiring"] },
  { match: /video|editor|motion|youtube|animation/i, role: "Video editor",
    nouns: ["video editor", "YouTube editor", "motion designer", "animator"],
    services: ["video editing", "short-form edits", "motion graphics"],
    subreddits: ["forhire", "VideoEditing", "NewTubers", "HungryArtists"], tags: ["videoediting", "hiring"] },
  { match: /photo/i, role: "Photographer",
    nouns: ["photographer", "product photographer", "wedding photographer"],
    services: ["product photography", "event photography", "headshots"],
    subreddits: ["forhire", "photography", "weddingplanning"], tags: ["photographer"] },
  { match: /writ|copy|content|ghost/i, role: "Writer",
    nouns: ["copywriter", "content writer", "ghostwriter", "technical writer"],
    services: ["copywriting", "blog content", "ghostwriting"],
    subreddits: ["forhire", "HireAWriter", "freelanceWriters"], tags: ["copywriting", "hiring"] },
  { match: /account|bookkeep|tax|cpa|cfo/i, role: "Accountant",
    nouns: ["accountant", "bookkeeper", "CPA", "tax advisor", "fractional CFO"],
    services: ["bookkeeping", "tax filing", "fractional CFO"],
    subreddits: ["smallbusiness", "Entrepreneur", "tax", "Bookkeeping"], tags: ["accounting"] },
  { match: /law|legal|attorney|solicitor/i, role: "Law firm",
    nouns: ["lawyer", "attorney", "legal advice", "contract lawyer"],
    services: ["contract review", "company formation", "legal advice"],
    subreddits: ["smallbusiness", "Entrepreneur", "startups"], tags: ["legal"] },
  { match: /ai|automation|chatbot|machine learning|ml\b|data/i, role: "AI & automation studio",
    nouns: ["AI developer", "automation expert", "chatbot developer", "data scientist", "Zapier expert", "n8n expert"],
    services: ["AI automation", "chatbots", "workflow automation", "data pipelines"],
    subreddits: ["forhire", "automation", "nocode", "Entrepreneur", "SaaS"], tags: ["ai", "automation", "hiring"] },
  { match: /construct|contractor|builder|plumb|electric|roof/i, role: "Contractor",
    nouns: ["contractor", "builder", "renovation contractor", "plumber", "electrician"],
    services: ["renovation", "construction", "repairs"],
    subreddits: ["HomeImprovement", "Renovations", "homeowners"], tags: ["contractor"] },
  { match: /real estate|realtor|property/i, role: "Real estate agent",
    nouns: ["realtor", "real estate agent", "property manager"],
    services: ["buying", "selling", "property management"],
    subreddits: ["RealEstate", "FirstTimeHomeBuyer", "realestateinvesting"], tags: ["realestate"] },
  { match: /tutor|teach|coach|course/i, role: "Tutor / coach",
    nouns: ["tutor", "coach", "mentor", "teacher"],
    services: ["tutoring", "coaching", "mentoring"],
    subreddits: ["tutor", "forhire", "learnprogramming"], tags: ["tutor"] },
];

const REQUEST_TEMPLATES = ["looking for {n}", "need {a} {n}", "hiring {a} {n}", "recommend {a} {n}", "{n} needed"];

const article = (n: string) => (/^[aeiou]/i.test(n) ? "an" : "a");

/** Turns "I am an architect firm in Pune" into keywords, search queries, hashtags and subreddits. */
export function rulesProfile(prompt: string): NicheProfile {
  const hits = NICHES.filter((n) => n.match.test(prompt));
  let nouns: string[], services: string[], subs: string[], tags: string[], role: string, heads: string[], not: string[] = [];
  if (hits.length) {
    role = hits.map((h) => h.role).join(" + ");
    nouns = uniq(hits.flatMap((h) => h.nouns));
    services = uniq(hits.flatMap((h) => h.services));
    subs = uniq(["forhire", ...hits.flatMap((h) => h.subreddits)]);
    tags = uniq(["hiring", ...hits.flatMap((h) => h.tags)]);
    heads = hits.map((h) => h.nouns[0].toLowerCase());
    not = hits.flatMap((h) => h.not || []);
  } else {
    // "I am a <thing>" / "we are <thing>": use the thing itself
    const m = prompt.match(/(?:i am|i'm|we are|we're|i run|we run)\s+(?:an?\s+|the\s+)?([a-z0-9 &/+-]{3,40})/i);
    const thing = (m ? m[1] : prompt).replace(/\b(firm|company|agency|studio|business|freelancer|in .*)$/i, "").trim().slice(0, 40);
    role = thing || "Service provider";
    nouns = uniq([thing, `${thing} services`].filter(Boolean));
    services = nouns;
    subs = ["forhire", "smallbusiness", "Entrepreneur"];
    tags = ["hiring", thing.replace(/\W+/g, "").toLowerCase()].filter(Boolean);
    heads = [thing.toLowerCase()];
  }
  const queries = uniq(
    nouns.slice(0, 4).flatMap((n) => REQUEST_TEMPLATES.slice(0, 3).map((t) => t.replace("{n}", n).replace("{a}", article(n)))),
  ).slice(0, 10);
  return {
    role,
    services,
    keywords: uniq([...heads, ...nouns.map((n) => n.toLowerCase()), ...services.map((n) => n.toLowerCase())]).slice(0, 25),
    negative: uniq(["for hire", "hire me", "available for work", "my portfolio", "offering my services", ...not]),
    queries,
    hashtags: tags.slice(0, 6),
    subreddits: subs.slice(0, 10),
    source: "rules",
  };
}

export function uniq<T>(xs: T[]): T[] {
  return [...new Set(xs)];
}

// ---- buyer-intent heuristics ------------------------------------------------------------------------------

const BUY = [
  /\blooking for\b/i, /\bneed(s|ed)? (a|an|some|someone|help)\b/i, /\[hiring\]/i, /\bhiring\b/i, /\bseeking\b/i,
  /\brecommend(ation)?s?\b/i, /\banyone know\b/i, /\bwho can\b/i, /\bquote\b/i, /\bbudget\b/i, /\$\s?\d/,
  /\bwilling to pay\b/i, /\bpaid\b/i, /\bcan someone\b/i, /\bwant(ing)? to hire\b/i, /\bin search of\b/i,
];
const SELL = [/\[for hire\]/i, /\bhire me\b/i, /\bavailable for (work|hire|projects)\b/i, /\bmy portfolio\b/i,
  /\bi('m| am) (a|an) (freelance|experienced)\b/i, /\boffering\b/i, /\bdm me for\b/i, /\bopen to work\b/i];

/** 0-100: does this read like someone asking to BUY this niche's service? */
export function heuristicScore(text: string, profile: NicheProfile, postedAt: number, windowMs: number): { score: number; reason: string } {
  const t = text.toLowerCase();
  const title = t.split("\n")[0];
  const kw = profile.keywords.filter((k) => k && t.includes(k));
  const inTitle = kw.some((k) => title.includes(k));
  const buy = BUY.filter((r) => r.test(text)).length;
  const sell = SELL.filter((r) => r.test(text)).length + profile.negative.filter((n) => n && t.includes(n)).length;
  const fresh = Math.max(0, 1 - (Date.now() - postedAt) / Math.max(windowMs, 1));
  let score = Math.min(40, kw.length * 14) + (inTitle ? 10 : 0) + Math.min(36, buy * 12) + Math.round(fresh * 14) - sell * 30;
  if (!kw.length) score = Math.min(score, 10);
  score = Math.max(0, Math.min(100, score));
  const why = [
    kw.length ? `mentions ${kw.slice(0, 3).join(", ")}` : "no niche keyword",
    buy ? "asks for help / hiring language" : "no clear request",
    sell ? "looks like a seller or another field" : "",
  ].filter(Boolean);
  return { score, reason: why.join(" · ") };
}
