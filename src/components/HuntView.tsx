"use client";

import clsx from "clsx";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useEffect, useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { PLATFORM_LABEL, REFRESH, timeAgo, windowLabel, type LeadStatus, type Platform } from "@/lib/meta";
import { HuntSettings, type Settings } from "./HuntSettings";
import { LeadCard } from "./LeadCard";

const TABS: { id: string; label: string; statuses?: LeadStatus[] }[] = [
  { id: "active", label: "Active" },
  { id: "new", label: "New", statuses: ["new"] },
  { id: "saved", label: "Saved", statuses: ["saved"] },
  { id: "contacted", label: "Contacted", statuses: ["contacted"] },
  { id: "won", label: "Won", statuses: ["won"] },
  { id: "dismissed", label: "Dismissed", statuses: ["dismissed"] },
];

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="panel px-4 py-3">
      <div className="text-[11px] uppercase tracking-[0.16em] text-mute">{label}</div>
      <div className="mt-1 font-mono text-2xl font-semibold text-chrome">{value}</div>
      {sub && <div className="truncate text-xs text-mute">{sub}</div>}
    </div>
  );
}

export function HuntView({ ownerKey, huntId, onDeleted }: { ownerKey: string; huntId: Id<"hunts">; onDeleted: () => void }) {
  const hunt = useQuery(api.hunts.get, { ownerKey, id: huntId });
  const stats = useQuery(api.leads.stats, { ownerKey, huntId });
  const runNow = useMutation(api.hunts.runNow);
  const remove = useMutation(api.hunts.remove);
  const update = useMutation(api.hunts.updateSettings);
  const markSeen = useMutation(api.hunts.markSeen);

  const [tab, setTab] = useState("active");
  const [sort, setSort] = useState<"score" | "recent">("score");
  const [plats, setPlats] = useState<Platform[]>([]);
  const [search, setSearch] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [draft, setDraft] = useState<Settings | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const leads = useQuery(api.leads.list, {
    ownerKey, huntId, sort,
    platforms: plats.length ? plats : undefined,
    statuses: TABS.find((t) => t.id === tab)?.statuses,
    search: search || undefined,
  });

  useEffect(() => {
    if (hunt?.newCount) markSeen({ ownerKey, id: huntId });
  }, [hunt?.newCount, huntId, ownerKey, markSeen]);

  if (hunt === undefined) return <div className="p-10"><div className="shimmer h-24 rounded-2xl" /></div>;
  if (hunt === null) return <div className="p-10 text-silver">This hunt no longer exists.</div>;

  const busy = hunt.status === "running" || hunt.status === "queued";
  const act = async (f: () => Promise<unknown>) => {
    setMsg(null);
    try { await f(); } catch (e) { setMsg(e instanceof ConvexError ? String(e.data) : "Something went wrong"); }
  };
  const top = stats ? Object.entries(stats.byPlatform).sort((a, b) => b[1] - a[1])[0] : undefined;

  return (
    <div className="fade-in mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 sm:py-10">
      {/* header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="mb-2 flex items-center gap-2 text-xs text-mute">
            {busy ? (
              <span className="flex items-center gap-2 text-chrome"><span className="pulse-dot h-2 w-2 rounded-full bg-chrome" />{hunt.phase || "Working"}…</span>
            ) : hunt.status === "error" ? (
              <span className="text-red-300">Last run failed</span>
            ) : (
              <span>{hunt.lastRunAt ? `Last run ${timeAgo(hunt.lastRunAt)}` : "Not run yet"}</span>
            )}
            <span>·</span>
            <span>{windowLabel(hunt.windowHours)} window</span>
            <span>·</span>
            <span>{REFRESH.find((r) => r.h === hunt.autoRefreshHours)?.label === "Off" ? "manual" : `auto ${REFRESH.find((r) => r.h === hunt.autoRefreshHours)?.label.toLowerCase()}`}</span>
          </div>
          <h1 className="chrome-text text-2xl font-semibold tracking-tight sm:text-3xl">{hunt.profile?.role || hunt.title}</h1>
          <p className="mt-1 text-sm text-silver/70">“{hunt.prompt}”</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button disabled={busy} onClick={() => act(() => runNow({ ownerKey, id: huntId }))} className="silver-btn rounded-xl px-4 py-2 text-sm font-semibold">
            {busy ? "Hunting…" : "Run now"}
          </button>
          <button
            onClick={() => { setDraft({ platforms: hunt.platforms, windowHours: hunt.windowHours, maxPosts: hunt.maxPosts, minScore: hunt.minScore, autoRefreshHours: hunt.autoRefreshHours }); setShowSettings(!showSettings); }}
            className="ghost-btn rounded-xl px-4 py-2 text-sm"
          >
            Settings
          </button>
        </div>
      </div>
      {busy && <div className="shimmer mt-4 h-px w-full" />}
      {msg && <p className="mt-3 text-sm text-red-300">{msg}</p>}
      {hunt.lastError && !busy && <p className="mt-3 text-sm text-red-300">{hunt.lastError}</p>}

      {showSettings && draft && (
        <div className="panel glow mt-5 p-5">
          <HuntSettings value={draft} onChange={setDraft} />
          <div className="mt-5 flex flex-wrap justify-between gap-2">
            <button
              onClick={() => { if (confirm("Delete this hunt and all its leads?")) act(async () => { await remove({ ownerKey, id: huntId }); onDeleted(); }); }}
              className="ghost-btn rounded-xl px-4 py-2 text-sm text-red-300"
            >
              Delete hunt
            </button>
            <div className="flex gap-2">
              <button onClick={() => setShowSettings(false)} className="ghost-btn rounded-xl px-4 py-2 text-sm">Cancel</button>
              <button
                disabled={!draft.platforms.length}
                onClick={() => act(async () => { await update({ ownerKey, id: huntId, ...draft }); setShowSettings(false); })}
                className="silver-btn rounded-xl px-4 py-2 text-sm font-semibold"
              >
                Save settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* stats */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Leads" value={stats?.total ?? "—"} sub="kept after scoring" />
        <Stat label="Hot (75+)" value={stats?.hot ?? "—"} sub="ready-to-buy posts" />
        <Stat label="Contacted" value={(stats?.byStatus.contacted ?? 0) + (stats?.byStatus.won ?? 0)} sub={`${stats?.byStatus.won ?? 0} won`} />
        <Stat label="Top source" value={top ? PLATFORM_LABEL[top[0] as Platform] : "—"} sub={top ? `${top[1]} leads` : "waiting for first run"} />
      </div>

      {/* what BAGI understood + source report */}
      {(hunt.profile || hunt.lastReport) && (
        <details className="panel mt-3 p-4 text-sm">
          <summary className="cursor-pointer select-none text-silver">
            How BAGI searched {hunt.profile?.source === "ai" ? "(AI profile)" : hunt.profile ? "(rule profile: add an Anthropic key for AI)" : ""}
          </summary>
          {hunt.profile && (
            <div className="mt-4 grid gap-3">
              {([["Services", hunt.profile.services], ["Buyer keywords", hunt.profile.keywords], ["Search phrases", hunt.profile.queries], ["Subreddits", hunt.profile.subreddits.map((s) => `r/${s}`)], ["Hashtags", hunt.profile.hashtags.map((s) => `#${s}`)]] as const).map(([k, xs]) => (
                <div key={k}>
                  <div className="mb-1 text-[11px] uppercase tracking-[0.16em] text-mute">{k}</div>
                  <div className="flex flex-wrap gap-1.5">{xs.map((x) => <span key={x} className="chip rounded-md px-2 py-0.5 text-xs">{x}</span>)}</div>
                </div>
              ))}
            </div>
          )}
          {hunt.lastReport && (
            <div className="mt-4">
              <div className="mb-1 text-[11px] uppercase tracking-[0.16em] text-mute">Last run, per source</div>
              <div className="grid gap-1 font-mono text-xs">
                {hunt.lastReport.map((r) => (
                  <div key={r.platform} className="flex flex-wrap gap-x-3">
                    <span className="w-28 text-silver">{r.platform}</span>
                    <span className="text-mute">{r.fetched} read · {r.kept} kept</span>
                    {r.error && <span className="text-amber-200/80">{r.error}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </details>
      )}

      {/* filters */}
      <div className="sticky top-0 z-10 -mx-2 mt-6 bg-ink/80 px-2 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 overflow-x-auto">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={clsx("rounded-lg px-3 py-1.5 text-sm whitespace-nowrap", tab === t.id ? "chip-on" : "chip")}>
                {t.label}
                {t.statuses && stats?.byStatus[t.statuses[0]] ? <span className="ml-1.5 font-mono text-xs text-mute">{stats.byStatus[t.statuses[0]]}</span> : null}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter…" className="glow-input w-36 rounded-lg px-3 py-1.5 text-sm sm:w-48" />
            <select value={sort} onChange={(e) => setSort(e.target.value as "score" | "recent")} className="glow-input rounded-lg px-2 py-1.5 text-sm">
              <option value="score">Best match</option>
              <option value="recent">Newest</option>
            </select>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {hunt.platforms.map((p) => (
            <button
              key={p}
              onClick={() => setPlats(plats.includes(p) ? plats.filter((x) => x !== p) : [...plats, p])}
              className={clsx("rounded-full px-2.5 py-0.5 text-xs", plats.includes(p) ? "chip-on" : "chip")}
            >
              {PLATFORM_LABEL[p]} {stats?.byPlatform[p] ? <span className="font-mono text-mute">{stats.byPlatform[p]}</span> : null}
            </button>
          ))}
        </div>
      </div>

      {/* leads */}
      <div className="mt-3 grid gap-3">
        {leads === undefined ? (
          [0, 1, 2].map((i) => <div key={i} className="shimmer h-28 rounded-2xl" />)
        ) : leads.length === 0 ? (
          <div className="panel p-10 text-center text-silver/80">
            {busy ? "BAGI is reading the platforms. Leads appear here live." : tab === "active" && !search && !plats.length
              ? "No matching posts in this window yet. Try a longer window, a lower minimum score, or more platforms."
              : "Nothing matches these filters."}
          </div>
        ) : (
          leads.map((l) => <LeadCard key={l._id} lead={l} ownerKey={ownerKey} />)
        )}
      </div>
    </div>
  );
}
