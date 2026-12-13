"use client";

import clsx from "clsx";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useEffect, useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { PLATFORM_LABEL, REFRESH, accessMailto, timeAgo, windowLabel, type LeadStatus, type Platform } from "@/lib/meta";
import type { Me } from "./AccessNote";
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

function Stat({ label, value, sub, text = false }: { label: string; value: React.ReactNode; sub?: string; text?: boolean }) {
  return (
    <div className="px-4 py-3">
      <div className="text-sm text-muted">{label}</div>
      <div className={clsx("mt-1 text-2xl text-ink", !text && "measured")}>{value}</div>
      {sub && <div className="truncate text-xs text-muted">{sub}</div>}
    </div>
  );
}

export function HuntView({ huntId, me, onDeleted }: { huntId: Id<"hunts">; me: Me | null; onDeleted: () => void }) {
  const hunt = useQuery(api.hunts.get, { id: huntId });
  const stats = useQuery(api.leads.stats, { huntId });
  const runNow = useMutation(api.hunts.runNow);
  const remove = useMutation(api.hunts.remove);
  const update = useMutation(api.hunts.updateSettings);
  const markSeen = useMutation(api.hunts.markSeen);

  const [tab, setTab] = useState("active");
  const [sort, setSort] = useState<"score" | "recent">("score");
  const [plats, setPlats] = useState<Platform[]>([]);
  const [search, setSearch] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draft, setDraft] = useState<Settings | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const leads = useQuery(api.leads.list, {
    huntId,
    sort,
    platforms: plats.length ? plats : undefined,
    statuses: TABS.find((t) => t.id === tab)?.statuses,
    search: search || undefined,
  });

  useEffect(() => {
    if (hunt?.newCount) markSeen({ id: huntId });
  }, [hunt?.newCount, huntId, markSeen]);

  if (hunt === undefined)
    return (
      <div className="mx-auto max-w-5xl p-6 sm:p-10" aria-busy="true">
        <div className="skeleton h-24" />
      </div>
    );
  if (hunt === null) return <div className="mx-auto max-w-5xl p-6 text-ink-2 sm:p-10">This hunt no longer exists.</div>;

  const free = me?.plan === "free";
  const busy = hunt.status === "running" || hunt.status === "queued";
  const act = async (f: () => Promise<unknown>) => {
    setMsg(null);
    try {
      await f();
    } catch (e) {
      setMsg(e instanceof ConvexError ? String(e.data) : "Something went wrong");
    }
  };
  const top = stats ? Object.entries(stats.byPlatform).sort((a, b) => b[1] - a[1])[0] : undefined;
  const refresh = REFRESH.find((r) => r.h === hunt.autoRefreshHours);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 sm:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
            {busy ? (
              <span className="working text-cool" role="status">{hunt.phase || "Working"}</span>
            ) : hunt.status === "error" ? (
              <span className="text-bad">Last run failed</span>
            ) : (
              <span>{hunt.lastRunAt ? <>Last run <span className="measured text-cool">{timeAgo(hunt.lastRunAt)}</span></> : "Not run yet"}</span>
            )}
            <span>{windowLabel(hunt.windowHours)} window</span>
            <span>{!refresh || refresh.h === 0 ? "Manual runs" : `Auto-refresh ${refresh.label.toLowerCase()}`}</span>
          </div>
          <h1 className="text-[clamp(1.6rem,3vw,2.2rem)]">{hunt.profile?.role || hunt.title}</h1>
          <p className="mt-1 text-sm text-ink-2">“{hunt.prompt}”</p>
        </div>
        <div className="flex shrink-0 gap-2">
          {free ? (
            <a className="btn" href={accessMailto(me?.username)} title="Re-runs come with full access">Ask to run again</a>
          ) : (
            <button disabled={busy} onClick={() => act(() => runNow({ id: huntId }))} className="btn btn--primary">
              {busy ? "Hunting" : "Run now"}
            </button>
          )}
          <button
            aria-expanded={showSettings}
            onClick={() => {
              setDraft({ platforms: hunt.platforms, windowHours: hunt.windowHours, maxPosts: hunt.maxPosts, minScore: hunt.minScore, autoRefreshHours: hunt.autoRefreshHours });
              setShowSettings(!showSettings);
              setConfirmDelete(false);
            }}
            className="btn"
          >
            Settings
          </button>
        </div>
      </div>
      {msg && <p role="alert" className="mt-3 text-sm text-bad">{msg}</p>}
      {hunt.lastError && !busy && <p role="alert" className="mt-3 text-sm text-bad">{hunt.lastError}</p>}

      {showSettings && draft && (
        <section className="panel mt-5 p-5" aria-label="Hunt settings">
          <HuntSettings value={draft} onChange={setDraft} lockRefresh={free} />
          {free && <p className="mt-4 text-sm text-muted">Saved settings apply to the next run, which needs full access.</p>}
          <div className="mt-5 flex flex-wrap justify-between gap-2">
            {confirmDelete ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-ink-2">Delete this hunt and all its leads?</span>
                <button onClick={() => act(async () => { await remove({ id: huntId }); onDeleted(); })} className="btn btn--danger">Delete</button>
                <button onClick={() => setConfirmDelete(false)} className="btn btn--quiet">Keep it</button>
              </div>
            ) : (
              <button onClick={() => setConfirmDelete(true)} className="btn btn--quiet btn--danger">Delete hunt</button>
            )}
            <div className="flex gap-2">
              <button onClick={() => setShowSettings(false)} className="btn btn--quiet">Cancel</button>
              <button
                disabled={!draft.platforms.length}
                onClick={() => act(async () => { await update({ id: huntId, ...draft }); setShowSettings(false); })}
                className="btn btn--primary"
              >
                Save settings
              </button>
            </div>
          </div>
        </section>
      )}

      <div className="panels mt-6 grid-cols-2 sm:grid-cols-4">
        <Stat label="Leads" value={stats?.total ?? "0"} sub="kept after scoring" />
        <Stat label="Hot, 75 and up" value={stats?.hot ?? "0"} sub="ready to buy" />
        <Stat label="Contacted" value={(stats?.byStatus.contacted ?? 0) + (stats?.byStatus.won ?? 0)} sub={`${stats?.byStatus.won ?? 0} won`} />
        <Stat text label="Top source" value={top ? PLATFORM_LABEL[top[0] as Platform] : "None yet"} sub={top ? `${top[1]} leads` : "waiting for the first run"} />
      </div>

      {(hunt.profile || hunt.lastReport) && (
        <details className="panel mt-3 p-4 text-sm">
          <summary className="cursor-pointer select-none text-ink-2">
            How BAGI searched{hunt.profile?.source === "ai" ? ", with an AI profile" : hunt.profile ? ", with the rule profile (add an Anthropic key for AI)" : ""}
          </summary>
          {hunt.profile && (
            <div className="mt-4 grid gap-3">
              {(
                [
                  ["Services", hunt.profile.services],
                  ["Buyer keywords", hunt.profile.keywords],
                  ["Search phrases", hunt.profile.queries],
                  ["Subreddits", hunt.profile.subreddits.map((s) => `r/${s}`)],
                  ["Hashtags", hunt.profile.hashtags.map((s) => `#${s}`)],
                ] as const
              ).map(([k, xs]) => (
                <div key={k}>
                  <div className="mb-1 text-sm text-muted">{k}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {xs.map((x) => (
                      <span key={x} className="chip chip--static min-h-0 py-0.5 text-xs">{x}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          {hunt.lastReport && (
            <div className="mt-4">
              <div className="mb-1 text-sm text-muted">Last run, per source</div>
              <table className="measured w-full text-left text-xs">
                <thead className="text-muted">
                  <tr>
                    <th className="py-1 pr-3 font-normal">Source</th>
                    <th className="py-1 pr-3 font-normal">Read</th>
                    <th className="py-1 pr-3 font-normal">Kept</th>
                    <th className="py-1 font-normal">Note</th>
                  </tr>
                </thead>
                <tbody>
                  {hunt.lastReport.map((r) => (
                    <tr key={r.platform} className="border-t border-rule">
                      <td className="py-1 pr-3 text-ink-2">{r.platform}</td>
                      <td className="py-1 pr-3 text-cool">{r.fetched}</td>
                      <td className="py-1 pr-3 text-cool">{r.kept}</td>
                      <td className="py-1 text-bad">{r.error ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </details>
      )}

      <div className="sticky top-0 z-10 -mx-2 mt-6 border-b border-rule bg-paper/95 px-2 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 overflow-x-auto" role="group" aria-label="Status">
            {TABS.map((t) => (
              <button key={t.id} aria-pressed={tab === t.id} onClick={() => setTab(t.id)} className="chip whitespace-nowrap">
                {t.label}
                {t.statuses && stats?.byStatus[t.statuses[0]] ? <span className="measured text-xs text-muted">{stats.byStatus[t.statuses[0]]}</span> : null}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2">
            <label htmlFor="lead-filter" className="visually-hidden">Filter leads</label>
            <input id="lead-filter" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter" className="field w-36 sm:w-48" />
            <label htmlFor="lead-sort" className="visually-hidden">Sort leads</label>
            <select id="lead-sort" value={sort} onChange={(e) => setSort(e.target.value as "score" | "recent")} className="field w-auto">
              <option value="score">Best match</option>
              <option value="recent">Newest</option>
            </select>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Platforms">
          {hunt.platforms.map((p) => (
            <button key={p} aria-pressed={plats.includes(p)} onClick={() => setPlats(plats.includes(p) ? plats.filter((x) => x !== p) : [...plats, p])} className="chip">
              {PLATFORM_LABEL[p]}
              {stats?.byPlatform[p] ? <span className="measured text-xs text-muted">{stats.byPlatform[p]}</span> : null}
            </button>
          ))}
        </div>
      </div>

      <div className={clsx("mt-3 grid gap-3")}>
        {leads === undefined ? (
          [0, 1, 2].map((i) => <div key={i} className="skeleton h-32" aria-hidden="true" />)
        ) : leads.length === 0 ? (
          <div className="panel p-10 text-center text-ink-2">
            {busy
              ? "BAGI is reading the platforms. Leads appear here as they are scored."
              : tab === "active" && !search && !plats.length
                ? "No matching posts in this window yet. Try a longer window, a lower minimum score or more platforms."
                : "Nothing matches these filters."}
          </div>
        ) : (
          leads.map((l) => <LeadCard key={l._id} lead={l} />)
        )}
      </div>
    </div>
  );
}
