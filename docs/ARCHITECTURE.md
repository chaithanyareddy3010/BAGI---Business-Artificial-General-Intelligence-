# BAGI architecture

## Data model (Convex)

**hunts**: one per "I am a …" prompt.

| field | meaning |
|---|---|
| `ownerKey` | the browser's private workspace key (24–80 chars, `[A-Za-z0-9_-]`) |
| `prompt`, `title` | what the user typed |
| `profile` | niche profile: `role, services, keywords, negative, queries, hashtags, subreddits, source (ai/rules)`; built on the first run, reused after |
| `platforms` | `reddit, hackernews, bluesky, freelancer, mastodon, remoteok, x, web` |
| `windowHours` | only posts newer than this (1 h – 90 days) |
| `maxPosts` | posts kept per run (5–200) |
| `minScore` | intent score cut-off (0–95) |
| `autoRefreshHours` | 0 (manual), 1, 3, 6, 12, 24 |
| `status`, `phase` | `idle / queued / running / error` + live phase text |
| `lastRunAt`, `nextRunAt`, `lastError`, `lastReport` | run bookkeeping and the per-source report |
| `leadCount`, `newCount` | counters for the sidebar |

**leads**: one per post per hunt. `key = platform:externalId` keeps a post from being saved twice in a hunt.
Fields: `platform, url, title, body, author, authorUrl, community, postedAt, score, reason, budget, status, foundAt`.
Indexes: `by_hunt_key` (dedupe), `by_hunt_score` and `by_hunt_posted` (feed sorts).

## Run lifecycle

1. `hunts.create` / `hunts.runNow` / cron `hunts.dispatchDue` set `status=queued` and schedule `engine.runHunt`.
2. `engine.runHunt` (Node action) calls `hunts.claim`: only one run per hunt at a time (a run stuck for 15 min is taken over).
3. Profile: `aiProfile` (Claude, structured output) when `ANTHROPIC_API_KEY` is set, else `rulesProfile`.
4. Fetch: all platform adapters in parallel, each failing on its own (errors go into `lastReport`).
5. Filter: window, dedupe, drop keys already saved (`hunts.knownKeys`), rule pre-score, keep the top `3 × maxPosts` (≤150).
6. Judge: `aiScore` in batches of 30, in parallel; any batch that fails keeps its rule scores.
7. Save the top `maxPosts` with `score ≥ minScore` (`hunts.saveLeads`), then `hunts.finish` sets the next run time.

The UI subscribes to `hunts.list`, `hunts.get`, `leads.list` and `leads.stats`, so every phase change and every
new lead shows up without a refresh.

## Lead sources

| Platform | How | Key |
|---|---|---|
| Hacker News | Algolia `search_by_date`, stories + comments, `created_at_i > since` | none |
| Bluesky | `api.bsky.app/xrpc/app.bsky.feed.searchPosts`, `sort=latest`, `since` | none |
| Freelancer.com | `/api/projects/0.1/projects/active/?query=…&from_time=…` (budgets included) | none |
| Mastodon | public hashtag timelines on `MASTODON_INSTANCE` (default mastodon.social) | none |
| RemoteOK | public jobs API, filtered by niche keywords | none |
| Reddit | `oauth.reddit.com/search` (app-only OAuth) or Composio `REDDIT_SEARCH_ACROSS_SUBREDDITS` | Reddit app or Composio |
| X | API v2 recent search or Composio `TWITTER_RECENT_SEARCH` | X bearer or Composio |
| Open web | Claude with `web_search` (LinkedIn posts, forums, FB groups, Quora, Indie Hackers) | Anthropic |

Adding a source = one function in `convex/lib/sources.ts` returning `RawPost[]`, one literal in `schema.ts`'s
`platform` union, one entry in `src/lib/meta.ts`.

## Scoring

Rule score (always computed): niche keywords (+14 each, max 40) and a keyword in the title (+10), buyer language
like "looking for", "need a", "[hiring]", "recommend", "budget", "$" (+12 each, max 36), freshness (up to +14),
seller / other-field phrases (−30 each). No niche keyword caps the score at 10.

AI score (with a key): Claude reads each post against the niche profile and returns
`{score 0–100, intent buyer|seller|other, reason, budget}`; sellers are capped at 10.

## Security

- Every public query and mutation checks `ownerKey` against the hunt or lead it touches.
- Keys (Anthropic, Composio, Reddit, X) live only in Convex environment variables; the browser never sees them.
- Limits: 25 hunts per workspace, at most 200 posts per run, manual re-run at most once a minute.
- BAGI only reads public data and never posts or logs in anywhere.

## Next steps for paid plans

- Accounts (Convex Auth or Clerk) instead of anonymous keys, with a migration that adopts existing workspace keys.
- Per-plan quotas (hunts, runs per day, AI calls) enforced in `hunts.create` / `engine.runHunt`.
- Email / WhatsApp digest of hot leads (Convex action + Resend).
- AI reply drafts per lead (the THURSDAY cold-outreach playbook: permission-first, no price, no link).
