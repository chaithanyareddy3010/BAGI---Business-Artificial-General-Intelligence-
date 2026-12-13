import { v, ConvexError } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { components } from "./_generated/api";

// Admin only: these are internal functions, callable from the Convex dashboard or the CLI, never from the browser.
//   npx convex run access:grant '{"username":"someone@example.com"}'
//   npx convex run access:revoke '{"username":"someone@example.com"}'
//   npx convex run access:resetFree '{"username":"someone@example.com"}'
//   npx convex run access:list

async function userByName(ctx: QueryCtx | MutationCtx, username: string) {
  const name = username.trim().toLowerCase();
  const userId = await ctx.runQuery(components.authUsername.public.getUserIdByUsername, { username: name });
  if (!userId) throw new ConvexError(`No account named ${name}`);
  const id = ctx.db.normalizeId("users", userId);
  const user = id && (await ctx.db.get(id));
  if (!user) throw new ConvexError(`No account named ${name}`);
  return user;
}

export const grant = internalMutation({
  args: { username: v.string() },
  handler: async (ctx, { username }) => {
    const u = await userByName(ctx, username);
    await ctx.db.patch(u._id, { approved: true, approvedAt: Date.now() });
    return `Full access granted to ${username}`;
  },
});

export const revoke = internalMutation({
  args: { username: v.string() },
  handler: async (ctx, { username }) => {
    const u = await userByName(ctx, username);
    await ctx.db.patch(u._id, { approved: false });
    return `Access revoked for ${username}`;
  },
});

export const resetFree = internalMutation({
  args: { username: v.string() },
  handler: async (ctx, { username }) => {
    const u = await userByName(ctx, username);
    await ctx.db.patch(u._id, { freeRunsUsed: 0 });
    return `Free hunt restored for ${username}`;
  },
});

export const list = internalQuery({
  args: {},
  handler: async (ctx) => {
    const users = await ctx.db.query("users").take(1000);
    return Promise.all(
      users.map(async (u) => ({
        username: await ctx.runQuery(components.authUsername.public.getUsername, { userId: u._id }),
        approved: u.approved === true,
        freeRunsUsed: u.freeRunsUsed ?? 0,
        joined: new Date(u._creationTime).toISOString(),
      })),
    );
  },
});
