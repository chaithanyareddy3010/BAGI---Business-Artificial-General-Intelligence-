# BAGI: Business Artificial General Intelligence

**Describe your business in one line. BAGI finds the people who are publicly asking for it.**

Type *"I am an architecture firm in Pune"* and BAGI goes looking for posts like *"need an architect for a 3BHK
villa"*, *"can anyone recommend an interior designer?"* or *"[Hiring] someone to draw house plans"*. Type *"I am a
full-stack developer"* and every post asking for a developer, an MVP or a SaaS build lands in your feed. You pick
the platforms, how far back to look, how many posts you want and how often BAGI should hunt again. It keeps
running on a schedule, and new leads appear live.

BAGI is the lead engine from THURSDAY (H Lead / social scout), rebuilt as a multi-user web product.

**Live:** https://bagi-two.vercel.app (backend: Convex, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md))

---

## How it works

```
 "I am an architecture firm in Pune"
            │
            ▼
 1. UNDERSTAND   Claude (or the rule engine) turns the line into a niche profile:
                 services, buyer keywords, search phrases, subreddits, hashtags, seller/noise filters
            │
            ▼
 2. HUNT         every chosen platform is searched in parallel, only inside the time window
                 Reddit · X · Hacker News · Bluesky · Freelancer · Mastodon · RemoteOK · open web (AI web search)
            │
            ▼
 3. FILTER       de-duplicate, drop posts already seen in this hunt, rule pre-score
                 (buyer language +, niche keywords +, freshness +, seller / other-field −)
            │
            ▼
 4. JUDGE        Claude scores each post 0–100 for buying intent, explains why, extracts the budget;
                 sellers, job-seekers and noise go to the bottom
            │
            ▼
 5. DELIVER      the best N above your minimum score are saved; the UI updates live (Convex)
                 auto-refresh re-runs the hunt every 1/6/12/24 h and only adds new posts
```

You work the leads in the app: **Open post → Save → Contacted → Won**, or **Dismiss**.

## Features

- **One-line niche prompt** for any business: architects, interior designers, developers, designers, marketers,
  video editors, photographers, writers, accountants, lawyers, AI/automation agencies, contractors, realtors, tutors…
  The rules cover these. With an Anthropic key, any niche in any wording and any location works.
- **Platforms you choose:** Reddit, X/Twitter, Hacker News, Bluesky, Freelancer.com, Mastodon, RemoteOK and the
  open web (LinkedIn posts, forums, Facebook groups, Indie Hackers and Quora, via Claude web search).
- **Time window:** 24 h, 3, 7, 14, 30 or 90 days. **Posts per run:** 5–200. **Minimum intent score:** 0–90.
- **Always on:** auto-refresh hourly, every 6 h, 12 h or daily (Convex cron), with live updates and "new" badges.
- **Intent scoring with reasons:** every lead shows a 0–100 score, a one-line "why" and any stated budget.
- **Pipeline:** statuses (new / saved / contacted / won / dismissed), filters by platform, status and text, sort by
  best match or newest, per-hunt stats, and a per-source report showing what each platform returned or why it failed.
- **No sign-up:** each browser gets a private workspace key. "Copy workspace link" opens the same workspace on
  another device.
- **Grey / white / black / silver-glow UI**, responsive and phone-friendly.

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | **Next.js 16** (App Router, React 19, TypeScript) + **Tailwind CSS v4** | Fast static shell on Vercel's CDN; one client page that talks to Convex |
| Backend & DB | **Convex** (queries, mutations, Node actions, scheduler, crons) | Reactive database: leads stream into the UI without polling; built-in jobs and cron for always-on hunts |
| AI | **Claude** via `@anthropic-ai/sdk` (`claude-opus-5-5`, low effort, structured JSON outputs, server-side refusal fallback) | Niche understanding, buyer-intent judging, open-web search with the `web_search` tool |
| Sources | Public APIs: HN Algolia, Bluesky AppView, Freelancer.com, Mastodon, RemoteOK. Keyed: Reddit OAuth, X API v2, or **Composio** (`REDDIT_SEARCH_ACROSS_SUBREDDITS`, `TWITTER_RECENT_SEARCH`) | Same approach as THURSDAY: free sources first, Composio for platforms that need a connected account |
| Hosting | **Vercel** (web) + **Convex Cloud** (backend) | No servers to run |

## Project layout

```
bagi/
├─ convex/                    backend (deployed to Convex)
│  ├─ schema.ts               tables: hunts, leads (+ indexes)
│  ├─ hunts.ts                hunt API: create, list, get, settings, run now, delete, cron dispatch
│  ├─ leads.ts                lead feed (filters/sort), stats, status changes
│  ├─ engine.ts               the hunt run (Node action): understand → hunt → filter → judge → save
│  ├─ crons.ts                every 10 min: start hunts whose auto-refresh is due
│  └─ lib/
│     ├─ niche.ts             rule-based niche profiles + buyer-intent heuristics
│     ├─ sources.ts           platform adapters (HN, Bluesky, Freelancer, Mastodon, RemoteOK, Reddit, X, Composio)
│     └─ ai.ts                Claude: aiProfile, aiScore, aiWebPosts
├─ src/
│  ├─ app/                    layout, page, global theme (silver-glow CSS)
│  ├─ components/             App (sidebar), Composer (prompt + settings), HuntView, LeadCard, HuntSettings
│  └─ lib/                    workspace key, platform metadata
├─ docs/                      ARCHITECTURE.md, DEPLOYMENT.md
└─ .env.example
```

## Run it locally

```bash
npm install
npx convex dev          # first run: log in (or CONVEX_AGENT_MODE=anonymous for a local backend); writes .env.local
npm run dev -- -p 3220  # in a second terminal; open http://localhost:3220
```

Optional keys (set them on the Convex deployment, never in the frontend):

```bash
npx convex env set ANTHROPIC_API_KEY sk-ant-...      # AI profile + AI scoring + open-web search
npx convex env set COMPOSIO_API_KEY ...              # Reddit + X through Composio connected accounts
npx convex env set COMPOSIO_USER_ID default
npx convex env set REDDIT_CLIENT_ID ...              # or Reddit's own API (app-only OAuth)
npx convex env set REDDIT_CLIENT_SECRET ...
npx convex env set X_BEARER_TOKEN ...                # or X API v2 directly
```

Without any key BAGI still works: Hacker News, Bluesky, Freelancer, Mastodon and RemoteOK need none, and the rule
engine handles niche understanding and scoring. Reddit, X and the open web show "needs key" in the source report.

## Scripts

| command | does |
|---|---|
| `npm run dev` | Next.js dev server |
| `npm run build` | production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc` for the app and the Convex functions |
| `npx convex dev` | push functions to your dev deployment on every save |
| `npx convex deploy` | push functions to production |

## Limits and honest notes

- Workspaces are anonymous keys, not accounts: anyone with your workspace link can see and edit it. Swapping in
  Convex Auth or Clerk is the next step for paid plans (see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)).
- Reddit blocks anonymous requests from cloud servers, so Reddit needs Reddit API keys or Composio.
- X recent search covers 7 days and needs a paid X API tier or a Composio-connected X account.
- BAGI only reads public posts. It never posts, DMs or logs in on your behalf; you reply yourself.

## License

MIT
