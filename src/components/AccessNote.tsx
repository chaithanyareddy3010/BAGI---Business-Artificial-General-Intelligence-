"use client";

import { ACCESS_EMAIL, accessMailto } from "@/lib/meta";

export type Me = { username: string; plan: "free" | "full"; freeRuns: number; freeLeft: number | null };

/** What the account may do next, in one place: the free hunt, or how to get full access. */
export function AccessNote({ me, compact = false }: { me: Me; compact?: boolean }) {
  if (me.plan === "full") {
    return compact ? <p className="text-sm text-muted">Full access</p> : null;
  }
  const left = me.freeLeft ?? 0;
  if (compact) {
    return (
      <div className="grid gap-2">
        <p className="text-sm text-ink-2">{left > 0 ? "Free plan: one hunt left" : "Free plan: hunt used"}</p>
        <a className="btn" href={accessMailto(me.username)}>Ask for full access</a>
      </div>
    );
  }
  if (left > 0) {
    return (
      <p className="text-sm text-muted">
        Your account includes one free hunt: one run, no auto-refresh. Full access adds unlimited hunts, runs and auto-refresh; email{" "}
        <a className="link" href={accessMailto(me.username)}>{ACCESS_EMAIL}</a>.
      </p>
    );
  }
  return (
    <section className="panel grid gap-4 p-6" aria-labelledby="access-title">
      <h2 id="access-title" className="text-xl">Your free hunt is used.</h2>
      <p className="text-ink-2">
        Full access gives unlimited hunts, re-runs and auto-refresh every hour to every day. It is granted by hand: email{" "}
        <span className="text-ink">{ACCESS_EMAIL}</span> from any address and mention your account,{" "}
        <span className="measured text-cool">{me.username}</span>.
      </p>
      <div className="flex flex-wrap gap-2">
        <a className="btn btn--primary" href={accessMailto(me.username)}>Email for access</a>
      </div>
    </section>
  );
}
