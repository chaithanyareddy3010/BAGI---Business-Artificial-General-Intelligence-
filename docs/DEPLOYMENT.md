# Deploying BAGI

BAGI has two parts: the **Convex** backend (database, hunt engine, cron) and the **Next.js** frontend on **Vercel**.

## 1. Convex (backend)

```bash
npx convex login                 # once per machine
npx convex deploy -y             # creates/updates the production deployment, prints https://<name>.convex.cloud
```

Set the keys on the **production** deployment (all optional, see README):

```bash
npx convex env set --prod ANTHROPIC_API_KEY sk-ant-...
npx convex env set --prod COMPOSIO_API_KEY ...
npx convex env set --prod COMPOSIO_USER_ID default
npx convex env set --prod REDDIT_CLIENT_ID ...
npx convex env set --prod REDDIT_CLIENT_SECRET ...
npx convex env set --prod X_BEARER_TOKEN ...
```

The cron (`convex/crons.ts`) starts automatically with the deployment.

Accounts use Convex Auth, which signs its own tokens: there is no auth secret to set. After the first deploy, sign up
in the app and grant yourself full access:

```bash
npx convex run --prod access:grant '{"username":"you@example.com"}'
npx convex run --prod access:list
```

## 2. Vercel (frontend)

```bash
vercel link                                    # once: create/link the project
vercel env add NEXT_PUBLIC_CONVEX_URL production   # paste https://<name>.convex.cloud
vercel --prod
```

### Optional: one-step deploys from Vercel

Set the build command to `npx convex deploy --cmd 'npm run build'` and add a `CONVEX_DEPLOY_KEY` (Convex
dashboard → Settings → Deploy key) to Vercel. Each Vercel build then pushes the Convex functions first and injects
`NEXT_PUBLIC_CONVEX_URL` itself.

## Production URLs

| part | URL |
|---|---|
| Web app (Vercel) | https://bagi-two.vercel.app |
| Convex backend (prod) | https://effervescent-anteater-363.convex.cloud |
| Convex dashboard | https://dashboard.convex.dev/t/lchaithanyareddy2006/bagi |
| Vercel project | https://vercel.com/lchaithanyareddy2006-4367s-projects/bagi |

## Checks after a deploy

1. Open the web app, create an account, type "I am a full-stack developer", keep the default platforms and press
   **Start my free hunt**.
2. The phase line should move through Understanding → Searching → Scoring → Saving within about a minute.
3. Open **How BAGI searched**: each source shows posts read and kept, or why it failed (for example "needs key").
4. Press **New hunt**: a free account now sees "Your free hunt is used." with the access email.
