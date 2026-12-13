<div align="center">

# BAGI · Business AGI

**Describe your business in one line. BAGI finds the people publicly asking for it and scores how ready each one is to buy.**

[![Live app](https://img.shields.io/badge/live-bagi--two.vercel.app-f5b83d?style=flat-square)](https://bagi-two.vercel.app)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-111?style=flat-square&logo=nextdotjs)](https://nextjs.org)
[![Convex](https://img.shields.io/badge/backend-Convex-ee342f?style=flat-square)](https://convex.dev)
[![Claude](https://img.shields.io/badge/AI-Claude-d97757?style=flat-square)](https://www.anthropic.com/claude)
[![License: MIT](https://img.shields.io/badge/license-MIT-6fa8dc?style=flat-square)](LICENSE)

<img src="docs/images/hunt.png" alt="A BAGI hunt for a full-stack developer: 50 scored leads, 8 of them hot, with the best match from Freelancer at 96" width="100%" />

</div>

Type *"I am an architecture firm in Pune"* and BAGI goes looking for posts like *"need an architect for a 3BHK villa"*,
*"can anyone recommend an interior designer?"* or *"[Hiring] someone to draw house plans"*. Type *"I am a full-stack
developer"* and posts asking for a developer, an MVP or a SaaS build land in your feed, each with a 0 to 100
buying-intent score, a one-line reason and any budget the poster stated.

You choose the platforms, how far back to look, how many posts to keep and how often BAGI hunts again. New leads
appear live while a hunt runs.

## Try it

1. Open **https://bagi-two.vercel.app** and create an account with your email and a password.
2. Write one line about what you sell and press **Start my free hunt**.
3. Work the leads: **Open post**, then **Save**, **Contacted**, **Won** or **Dismiss**.

Every account gets **one free hunt**. Full access (unlimited hunts, re-runs and auto-refresh) is granted by hand:
email **[kushalmr2006@gmail.com](mailto:kushalmr2006@gmail.com?subject=BAGI%20full%20access)** and mention the
email you signed up with.

## Screens

| Sign in | Describe your business |
|---|---|
| <img src="docs/images/signin.png" alt="Sign-in screen with an example lead scored 92" /> | <img src="docs/images/composer.png" alt="The composer: one line about the business, platforms, time window, auto-refresh, posts per run and minimum score" /> |
| **Free hunt used** | **Phone** |
| <img src="docs/images/access.png" alt="The access panel shown once the free hunt is used, with an Email for access button" /> | <img src="docs/images/mobile.png" alt="The sign-in screen on a phone" width="260" /> |

## How it works

```mermaid
flowchart LR
    P["'I am an architecture firm in Pune'"] --> U
    U["1 Understand<br/>Claude or the rule engine builds a niche profile:<br/>services, buyer keywords, queries, subreddits, hashtags"] --> H
    H["2 Hunt<br/>every chosen platform, in parallel,<br/>only inside the time window"] --> F
    F["3 Filter<br/>de-duplicate, drop posts already seen,<br/>rule pre-score"] --> J
    J["4 Judge<br/>Claude scores buying intent 0-100,<br/>explains why, extracts the budget"] --> D
    D["5 Deliver<br/>best N above your minimum score,<br/>streamed live to the UI"]
    D -. "auto-refresh (full access)" .-> H
```

Sellers, job seekers and noise sink to the bottom. Without an Anthropic key the rule engine does steps 1 and 4 on its
own, so BAGI still works with zero keys.

## Features

- **One-line niche prompt** for any business: architects, interior designers, developers, designers, marketers,
  video editors, photographers, writers, accountants, lawyers, AI agencies, contractors, realtors, tutors. The rules
  cover these; with an Anthropic key any niche in any wording and any location works.
- **Platforms you choose:** Reddit, X, Hacker News, Bluesky, Freelancer.com, Mastodon, RemoteOK and the open web
  (LinkedIn posts, forums, Facebook groups, Indie Hackers and Quora through Claude web search).
- **Time window** of 24 hours to 90 days, **5 to 200 posts** per run, **minimum intent score** 0 to 90.
- **Always on** with full access: auto-refresh hourly, every 6 or 12 hours, or daily, driven by a Convex cron.
- **Intent scoring with reasons:** every lead shows its score, why it scored that way and any stated budget.
- **Pipeline:** new, saved, contacted, won and dismissed; filters by platform, status and text; sort by best match or
  newest; per-hunt stats and a per-source report that shows what each platform returned or why it failed.
- **Accounts and a free tier:** email and password sign-in (Convex Auth, Argon2id hashes, rate-limited attempts), one
  free hunt per account, full access granted from the CLI.

## Access model

| Plan | Hunts | Re-runs | Auto-refresh |
|---|---|---|---|
| Free, every new account | 1, run once | no | no |
| Full, granted by the admin | up to 25 | once a minute | hourly to daily |

The limits are enforced in Convex mutations, not in the browser. Admin commands (add `--prod` for production):

```bash
npx convex run access:list                                           # accounts, plan, free hunts used
npx convex run access:grant '{"username":"someone@example.com"}'     # full access
npx convex run access:revoke '{"username":"someone@example.com"}'
npx convex run access:resetFree '{"username":"someone@example.com"}' # give the free hunt back
```

To use a different contact address, change `ACCESS_CONTACT` in `convex/users.ts` and `ACCESS_EMAIL` in
`src/lib/meta.ts`.

## Architecture

```mermaid
flowchart TB
    subgraph Browser["Browser (Next.js 16 static page on Vercel)"]
      UI["React 19 UI<br/>ConvexAuthProvider + live useQuery"]
    end
    subgraph Convex["Convex Cloud"]
      AUTH["Convex Auth<br/>username + password components"]
      API["hunts.ts / leads.ts / users.ts<br/>queries + mutations, access checks"]
      ENG["engine.ts (Node action)<br/>understand, hunt, filter, judge, save"]
      CRON["crons.ts<br/>every 10 min: dispatch due hunts"]
      DB[("users, hunts, leads")]
    end
    SRC["Public sources<br/>HN Algolia, Bluesky, Freelancer,<br/>Mastodon, RemoteOK"]
    KEYED["Keyed sources<br/>Reddit OAuth, X API, Composio"]
    CLAUDE["Claude API<br/>profile, scoring, web search"]

    UI <-- "websocket: live queries" --> API
    UI --> AUTH
    API --> DB
    API -- "scheduler" --> ENG
    CRON --> API
    ENG --> SRC & KEYED & CLAUDE
    ENG --> DB
```

Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Deployment: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | **Next.js 16** (App Router, React 19, TypeScript) and **Tailwind CSS v4** | A static shell on Vercel's CDN; one client page that talks to Convex |
| Backend and DB | **Convex** (queries, mutations, Node actions, scheduler, crons) | Reactive database: leads stream into the UI without polling; built-in jobs and cron for always-on hunts |
| Auth | **Convex Auth** 2.x, username and password methods | Accounts with no third-party service and no secrets to configure |
| AI | **Claude** through `@anthropic-ai/sdk` (structured JSON outputs, `web_search` tool) | Niche understanding, buying-intent judging, open-web search |
| Sources | HN Algolia, Bluesky AppView, Freelancer.com, Mastodon, RemoteOK; Reddit OAuth, X API v2 or **Composio** | Free sources first, keyed platforms when you connect them |
| Hosting | **Vercel** (web) and **Convex Cloud** (backend) | No servers to run |

## Run it locally

Requirements: Node 20 or newer, and a free [Convex](https://convex.dev) account (or none, see below).

```bash
git clone https://github.com/chaithanyareddy3010/BAGI---Business-Artificial-General-Intelligence-.git bagi
cd bagi
npm install
npx convex dev          # first run: log in, pick a project; writes .env.local and keeps functions in sync
npm run dev             # second terminal; open http://localhost:3000
```

No Convex account? `CONVEX_AGENT_MODE=anonymous npx convex dev` runs a local backend on your machine.

Optional keys go on the Convex deployment, never in the frontend:

```bash
npx convex env set ANTHROPIC_API_KEY sk-ant-...   # AI profile, AI scoring, open-web search
npx convex env set COMPOSIO_API_KEY ...           # Reddit and X through Composio connected accounts
npx convex env set COMPOSIO_USER_ID default
npx convex env set REDDIT_CLIENT_ID ...           # or Reddit's own API (app-only OAuth)
npx convex env set REDDIT_CLIENT_SECRET ...
npx convex env set X_BEARER_TOKEN ...             # or X API v2 directly
```

With no keys, Hacker News, Bluesky, Freelancer, Mastodon and RemoteOK still work and the rule engine handles niche
understanding and scoring. Reddit, X and the open web show "needs key" in the source report.

Then create an account in the app and grant yourself full access:

```bash
npx convex run access:grant '{"username":"you@example.com"}'
```

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Next.js dev server |
| `npm run build` | production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc` for the app and the Convex functions |
| `npx convex dev` | push functions to your dev deployment on every save |
| `npx convex deploy` | push functions to production |

## Project layout

```
bagi/
├─ convex/                    backend (deployed to Convex)
│  ├─ convex.config.ts        Convex Auth components (auth, authPassword, authUsername)
│  ├─ auth.ts, auth.config.ts sign-up, sign-in, sessions
│  ├─ users.ts                plan, free-hunt quota, the "me" query
│  ├─ access.ts               admin-only: grant, revoke, resetFree, list
│  ├─ schema.ts               tables: users, hunts, leads (+ indexes)
│  ├─ hunts.ts                hunt API: create, list, get, settings, run now, delete, cron dispatch
│  ├─ leads.ts                lead feed (filters, sort), stats, status changes
│  ├─ engine.ts               the hunt run (Node action): understand, hunt, filter, judge, save
│  ├─ crons.ts                every 10 min: start hunts whose auto-refresh is due
│  └─ lib/                    niche rules, platform adapters, Claude calls
├─ src/
│  ├─ app/                    layout, page, globals.css + tokens.css + base.css (the Console theme)
│  ├─ components/             App, AuthScreen, Composer, HuntView, LeadCard, HuntSettings, AccessNote
│  └─ lib/meta.ts             platforms, windows, contact address
├─ docs/                      ARCHITECTURE.md, DEPLOYMENT.md, images/
└─ .env.example
```

## Design

The interface uses the **Console** theme: a graphite ground in three steps, hairline panels, Host Grotesk for what
people read and Atkinson Hyperlegible Mono for what BAGI measured. Amber marks a person and the one primary action;
cool blue marks a measured value such as a score, a time or a count.

It was redesigned with Claude Code plugins: [Hallmark](https://github.com/Nutlope/hallmark) dealt the theme and its
`sloplint` sweep passes with 0 findings, the [21st](https://21st.dev) `check` rule set caught two accessibility
issues in the mobile menu (fixed), and [unslop](https://github.com/jlwin/unslop_ai) did the writing pass on these
docs.

## Limits and honest notes

- Accounts use an email address as the sign-in name, but the address is not verified yet, so the free tier can be
  farmed with throwaway addresses. Email verification through Resend, or Google and GitHub sign-in, is the next step
  ([docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#next-steps-for-paid-plans)).
- Reddit blocks anonymous requests from cloud servers, so Reddit needs Reddit API keys or Composio.
- X recent search covers 7 days and needs a paid X API tier or a Composio-connected X account.
- BAGI only reads public posts. It never posts, sends DMs or logs in on your behalf; you reply yourself.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Before opening a PR, run
`npm run typecheck`, `npm run lint` and `npm run build`.

## License

[MIT](LICENSE)
