"use client";

import clsx from "clsx";
import { useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { timeAgo } from "@/lib/meta";
import { useWorkspaceKey } from "@/lib/workspace";
import { Composer } from "./Composer";
import { HuntView } from "./HuntView";

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="glow-strong flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-b from-white via-[#c9ccd3] to-[#80838c] font-mono text-sm font-bold text-ink">B</div>
      <div>
        <div className="chrome-text text-lg font-semibold leading-none tracking-[0.2em]">BAGI</div>
        <div className="text-[10px] tracking-[0.18em] text-mute">BUSINESS AGI</div>
      </div>
    </div>
  );
}

export function App() {
  const [ownerKey, setOwnerKey] = useWorkspaceKey();
  const [selected, setSelected] = useState<Id<"hunts"> | "new">("new");
  const [menu, setMenu] = useState(false);
  const hunts = useQuery(api.hunts.list, ownerKey ? { ownerKey } : "skip");

  if (!ownerKey) return null;

  const pick = (id: Id<"hunts"> | "new") => { setSelected(id); setMenu(false); };

  const copyLink = async () => {
    await navigator.clipboard.writeText(`${location.origin}/#ws=${ownerKey}`);
    alert("Private workspace link copied. Anyone with it can see and edit these hunts: open it on your other devices.");
  };

  const sidebar = (
    <aside className="flex h-full flex-col gap-4 p-4">
      <div className="flex items-center justify-between">
        <Logo />
        <button className="ghost-btn rounded-lg px-2 py-1 text-xs lg:hidden" onClick={() => setMenu(false)}>Close</button>
      </div>
      <button onClick={() => pick("new")} className="silver-btn rounded-xl px-4 py-2.5 text-sm font-semibold">+ New hunt</button>
      <div className="mt-2 text-[11px] uppercase tracking-[0.18em] text-mute">Your hunts</div>
      <nav className="-mx-1 flex-1 space-y-1 overflow-y-auto">
        {hunts === undefined && <div className="shimmer h-10 rounded-lg" />}
        {hunts?.length === 0 && <p className="px-1 text-sm text-mute">None yet. Describe your business to start.</p>}
        {hunts?.map((h) => {
          const busy = h.status === "running" || h.status === "queued";
          return (
            <button
              key={h._id}
              onClick={() => pick(h._id)}
              className={clsx("w-full rounded-xl px-3 py-2.5 text-left transition", selected === h._id ? "chip-on" : "hover:bg-white/[0.04]")}
            >
              <div className="flex items-center gap-2">
                <span className={clsx("h-1.5 w-1.5 shrink-0 rounded-full", busy ? "pulse-dot bg-chrome" : h.status === "error" ? "bg-red-400" : h.autoRefreshHours ? "bg-silver" : "bg-mute/50")} />
                <span className="truncate text-sm text-chrome">{h.profile?.role || h.title}</span>
                {h.newCount > 0 && <span className="ml-auto rounded-full bg-chrome px-1.5 font-mono text-[10px] font-semibold text-ink">{h.newCount}</span>}
              </div>
              <div className="mt-0.5 pl-3.5 text-[11px] text-mute">
                {h.leadCount} leads · {busy ? h.phase || "working" : h.lastRunAt ? timeAgo(h.lastRunAt) : "queued"}
              </div>
            </button>
          );
        })}
      </nav>
      <div className="space-y-2 border-t border-line pt-3 text-xs text-mute">
        <button onClick={copyLink} className="ghost-btn w-full rounded-lg px-3 py-2">Copy workspace link</button>
        <button
          onClick={() => {
            const k = prompt("Paste a workspace link or key to open it here:");
            const m = k?.match(/[A-Za-z0-9_-]{24,80}$/);
            if (m) { setOwnerKey(m[0]); pick("new"); }
          }}
          className="ghost-btn w-full rounded-lg px-3 py-2"
        >
          Open another workspace
        </button>
        <p className="px-1 leading-relaxed">No sign-up: this browser holds a private workspace key.</p>
      </div>
    </aside>
  );

  return (
    <div className="relative z-[1] flex min-h-screen">
      <div className="hidden w-72 shrink-0 border-r border-line bg-coal/60 backdrop-blur lg:block">
        <div className="sticky top-0 h-screen">{sidebar}</div>
      </div>
      {menu && (
        <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setMenu(false)}>
          <div className="h-full w-72 border-r border-line bg-coal" onClick={(e) => e.stopPropagation()}>{sidebar}</div>
        </div>
      )}
      <main className="min-w-0 flex-1">
        <div className="flex items-center justify-between border-b border-line px-4 py-3 lg:hidden">
          <Logo />
          <button onClick={() => setMenu(true)} className="ghost-btn rounded-lg px-3 py-1.5 text-sm">
            Hunts{hunts?.some((h) => h.newCount) ? " •" : ""}
          </button>
        </div>
        {selected === "new" ? (
          <Composer ownerKey={ownerKey} onCreated={(id) => pick(id)} />
        ) : (
          <HuntView key={selected} ownerKey={ownerKey} huntId={selected} onDeleted={() => pick("new")} />
        )}
      </main>
    </div>
  );
}
