import { v, ConvexError } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internalMutation, query } from "./_generated/server";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import { components } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";

/** Hunts every account may run before it needs access. */
export const FREE_RUNS = 1;
/** Where people ask for more. Shown in the app and in error messages. */
export const ACCESS_CONTACT = "kushalmr2006@gmail.com";
export const ACCESS_MESSAGE = `Your free hunt is used. Email ${ACCESS_CONTACT} to get full access.`;

export const createUser = internalMutation({
  args: { method: v.object({ name: v.literal("usernamePassword"), profile: v.object({}) }) },
  returns: v.id("users"),
  handler: async (ctx) => ctx.db.insert("users", { freeRunsUsed: 0, approved: false }),
});

export function hasAccess(u: Doc<"users">) {
  return u.approved === true;
}

export function freeLeft(u: Doc<"users">) {
  return hasAccess(u) ? Infinity : Math.max(0, FREE_RUNS - (u.freeRunsUsed ?? 0));
}

/** The signed-in user and the owner string their hunts and leads are stored under. */
export async function requireUser(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new ConvexError("Sign in to continue");
  const user = await ctx.db.get(userId);
  if (!user) throw new ConvexError("Account not found: sign in again");
  return { user, owner: ownerOf(user._id) };
}

export async function optionalUser(ctx: QueryCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) return null;
  const user = await ctx.db.get(userId);
  return user ? { user, owner: ownerOf(user._id) } : null;
}

export function ownerOf(id: Doc<"users">["_id"]) {
  return `u:${id}`;
}

export const me = query({
  args: {},
  handler: async (ctx) => {
    const me = await optionalUser(ctx);
    if (!me) return null;
    const username = await ctx.runQuery(components.authUsername.public.getUsername, { userId: me.user._id });
    const left = freeLeft(me.user);
    return {
      username: username ?? "",
      plan: hasAccess(me.user) ? ("full" as const) : ("free" as const),
      freeRuns: FREE_RUNS,
      freeLeft: Number.isFinite(left) ? left : null,
      contact: ACCESS_CONTACT,
    };
  },
});
