# Contributing to BAGI

Thanks for helping. BAGI is a Next.js 16 frontend on a Convex backend; the [README](README.md) explains how to run it.

## Before you start

- Read `AGENTS.md`: the installed Next.js and Convex versions ship their own docs in `node_modules`, and they win over
  what you remember.
- For a bigger change (a new platform adapter, a new plan, a schema change), open an issue first so we can agree on
  the shape.

## Workflow

1. Fork, then branch from `main`.
2. `npm install`, `npx convex dev` (or `CONVEX_AGENT_MODE=anonymous npx convex dev` for a local backend), `npm run dev`.
3. Make the change. Keep access checks on the server: every public query or mutation reads the caller with
   `requireUser` / `optionalUser` from `convex/users.ts`.
4. Run `npm run typecheck`, `npm run lint` and `npm run build`. All three must pass.
5. Open a pull request that says what changed and how you checked it, with a screenshot for UI changes.

## Adding a platform

Platform adapters live in `convex/lib/sources.ts`. Add the id to the `platform` union in `convex/schema.ts` and to
`PLATFORMS` in `src/lib/meta.ts`, return posts inside the hunt's time window, and report errors through the source
report instead of throwing, so one failing platform never stops a hunt.

## UI

The UI follows the Console theme in `src/app/tokens.css`: colours and fonts come from tokens, never literals; amber
is for a person or the primary action, cool blue for measured values. Every control needs a visible focus state.

## Security

Never commit keys. Report a vulnerability privately by email to kushalmr2006@gmail.com rather than in a public issue.
