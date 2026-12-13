"use client";

import clsx from "clsx";
import { useAuthActions } from "@convex-dev/auth/react";
import { AuthLoading, Authenticated, Unauthenticated, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { timeAgo } from "@/lib/meta";
import { AccessNote } from "./AccessNote";
import { AuthScreen } from "./AuthScreen";
import { Composer } from "./Composer";
import { HuntView } from "./HuntView";
import { Wordmark } from "./Wordmark";

export function App() {
  return (
    <>
      <AuthLoading>
        <div className="container py-12" aria-busy="true">
          <div className="skeleton h-14" />
        </div>
      </AuthLoading>
      <Unauthenticated>
        <AuthScreen />
      </Unauthenticated>
      <Authenticated>
        <Workspace />
      </Authenticated>
    </>
  );
}

function Workspace() {
  const { signOut } = useAuthActions();
  const me = useQuery(api.users.me);
  const hunts = useQuery(api.hunts.list);
  const [selected, setSelected] = useState<Id<"hunts"> | "new">("new");
  const [menu, setMenu] = useState(false);

  const pick = (id: Id<"hunts"> | "new") => {
    setSelected(id);
    setMenu(false);
  };

  const sidebar = (
    <nav aria-label="Hunts" className="flex h-full flex-col gap-4 p-4">
      <div className="flex items-center justify-between">
        <Wordmark />
        <button className="btn btn--quiet lg:hidden" onClick={() => setMenu(false)}>Close</button>
      </div>
      <button onClick={() => pick("new")} className={clsx("btn", selected === "new" && "border-accent")}>New hunt</button>
      <h2 className="mt-2 text-sm font-medium text-muted">Your hunts</h2>
      <ul className="-mx-1 flex-1 list-none space-y-1 overflow-y-auto p-0">
        {hunts === undefined && <li className="skeleton h-12" />}
        {hunts?.length === 0 && <li className="px-1 text-sm text-muted">None yet. Describe your business to start one.</li>}
        {hunts?.map((h) => {
          const busy = h.status === "running" || h.status === "queued";
          return (
            <li key={h._id}>
              <button
                onClick={() => pick(h._id)}
                aria-current={selected === h._id ? "page" : undefined}
                className={clsx(
                  "w-full rounded-pill border px-3 py-2 text-left transition-colors duration-100",
                  selected === h._id ? "border-rule-2 bg-paper-2" : "border-transparent hover:bg-paper-2",
                )}
              >
                <span className="flex items-center gap-2">
                  <span className="truncate text-sm text-ink">{h.profile?.role || h.title}</span>
                  {h.newCount > 0 && <span className="measured ml-auto rounded-[4px] bg-cool-soft px-1.5 text-xs text-cool">{h.newCount} new</span>}
                </span>
                <span className="mt-0.5 flex gap-3 text-xs text-muted">
                  <span className="measured">{h.leadCount} leads</span>
                  <span className={clsx(busy && "working text-cool", h.status === "error" && "text-bad")}>
                    {busy ? h.phase || "Working" : h.status === "error" ? "Failed" : h.lastRunAt ? timeAgo(h.lastRunAt) : "Queued"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="grid gap-3 border-t border-rule pt-4">
        {me && (
          <>
            <p className="truncate text-sm text-ink-2" title={me.username}>{me.username}</p>
            <AccessNote me={me} compact />
          </>
        )}
        <button onClick={() => void signOut()} className="btn btn--quiet">Sign out</button>
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-screen">
      <div className="hidden w-72 shrink-0 border-r border-rule bg-paper-3 lg:block">
        <div className="sticky top-0 h-screen">{sidebar}</div>
      </div>
      {menu && (
        <div className="fixed inset-0 z-30 lg:hidden" onKeyDown={(e) => e.key === "Escape" && setMenu(false)}>
          <button aria-label="Close menu" className="absolute inset-0 h-full w-full cursor-default bg-paper-3/80" onClick={() => setMenu(false)} />
          <div className="relative h-full w-72 border-r border-rule bg-paper-3">{sidebar}</div>
        </div>
      )}
      <main className="min-w-0 flex-1">
        <div className="flex items-center justify-between border-b border-rule px-4 py-3 lg:hidden">
          <Wordmark />
          <button onClick={() => setMenu(true)} className="btn">
            Hunts{hunts?.some((h) => h.newCount) ? ", new leads" : ""}
          </button>
        </div>
        {selected === "new" ? (
          <Composer me={me ?? null} onCreated={(id) => pick(id)} />
        ) : (
          <HuntView key={selected} huntId={selected} me={me ?? null} onDeleted={() => pick("new")} />
        )}
      </main>
    </div>
  );
}
