"use client";

import clsx from "clsx";
import { PLATFORMS, REFRESH, WINDOWS, type Platform } from "@/lib/meta";

export type Settings = {
  platforms: Platform[];
  windowHours: number;
  maxPosts: number;
  minScore: number;
  autoRefreshHours: number;
};

export const DEFAULT_SETTINGS: Settings = {
  platforms: ["reddit", "hackernews", "bluesky", "freelancer", "mastodon", "web"],
  windowHours: 168,
  maxPosts: 50,
  minScore: 40,
  autoRefreshHours: 6,
};

function Label({ children, hint, id }: { children: React.ReactNode; hint?: string; id?: string }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <span id={id} className="text-sm font-medium text-ink-2">{children}</span>
      {hint && <span className="measured text-sm text-cool">{hint}</span>}
    </div>
  );
}

export function HuntSettings({ value, onChange, lockRefresh = false }: { value: Settings; onChange: (s: Settings) => void; lockRefresh?: boolean }) {
  const set = (p: Partial<Settings>) => onChange({ ...value, ...p });
  const toggle = (id: Platform) =>
    set({ platforms: value.platforms.includes(id) ? value.platforms.filter((p) => p !== id) : [...value.platforms, id] });

  return (
    <div className="grid gap-6">
      <div role="group" aria-labelledby="lbl-platforms">
        <Label id="lbl-platforms" hint={`${value.platforms.length} selected`}>Platforms</Label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PLATFORMS.map((p) => {
            const on = value.platforms.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(p.id)}
                title={p.needsKey ? `${p.note}. Needs: ${p.needsKey}` : p.note}
                className="chip h-auto min-h-[52px] flex-col items-start justify-center gap-0 py-2 text-left"
              >
                <span className="block w-full truncate text-sm text-ink">{p.label}</span>
                <span className="block w-full truncate text-xs text-muted">{p.needsKey ? `needs ${p.needsKey}` : "free, no key"}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div role="group" aria-labelledby="lbl-window">
          <Label id="lbl-window">Posts from the last</Label>
          <div className="flex flex-wrap gap-1.5">
            {WINDOWS.map((w) => (
              <button key={w.h} type="button" aria-pressed={value.windowHours === w.h} onClick={() => set({ windowHours: w.h })} className="chip">
                {w.label}
              </button>
            ))}
          </div>
        </div>
        <div role="group" aria-labelledby="lbl-refresh">
          <Label id="lbl-refresh">Auto-refresh</Label>
          <div className="flex flex-wrap gap-1.5">
            {REFRESH.map((r) => {
              const locked = lockRefresh && r.h !== 0;
              return (
                <button
                  key={r.h}
                  type="button"
                  disabled={locked}
                  aria-pressed={(lockRefresh ? 0 : value.autoRefreshHours) === r.h}
                  onClick={() => set({ autoRefreshHours: r.h })}
                  className={clsx("chip", locked && "cursor-not-allowed opacity-45")}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
          {lockRefresh && <p className="mt-2 text-xs text-muted">Auto-refresh comes with full access.</p>}
        </div>
        <div>
          <Label hint={`${value.maxPosts} per run`}>
            <label htmlFor="maxPosts">Number of posts</label>
          </Label>
          <input id="maxPosts" type="range" min={5} max={200} step={5} value={value.maxPosts} onChange={(e) => set({ maxPosts: Number(e.target.value) })} />
        </div>
        <div>
          <Label hint={`${value.minScore} or more`}>
            <label htmlFor="minScore">Minimum intent score</label>
          </Label>
          <input id="minScore" type="range" min={0} max={90} step={5} value={value.minScore} onChange={(e) => set({ minScore: Number(e.target.value) })} />
        </div>
      </div>
    </div>
  );
}
