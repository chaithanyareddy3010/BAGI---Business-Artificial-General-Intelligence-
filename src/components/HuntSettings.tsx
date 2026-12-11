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

function Label({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-mute">{children}</span>
      {hint && <span className="font-mono text-xs text-silver">{hint}</span>}
    </div>
  );
}

export function HuntSettings({ value, onChange }: { value: Settings; onChange: (s: Settings) => void }) {
  const set = (p: Partial<Settings>) => onChange({ ...value, ...p });
  const toggle = (id: Platform) =>
    set({ platforms: value.platforms.includes(id) ? value.platforms.filter((p) => p !== id) : [...value.platforms, id] });

  return (
    <div className="grid gap-6">
      <div>
        <Label hint={`${value.platforms.length} selected`}>Platforms</Label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PLATFORMS.map((p) => {
            const on = value.platforms.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => toggle(p.id)}
                title={p.needsKey ? `${p.note}. Needs: ${p.needsKey}` : p.note}
                className={clsx("flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition", on ? "chip-on" : "chip hover:border-[#44444c]")}
              >
                <span
                  className={clsx(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-semibold",
                    on ? "bg-chrome text-ink" : "bg-steel text-mute",
                  )}
                >
                  {p.glyph}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm">{p.label}</span>
                  <span className="block truncate text-[11px] text-mute">{p.needsKey ? `key: ${p.needsKey}` : "free, no key"}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <Label>Posts from the last</Label>
          <div className="flex flex-wrap gap-1.5">
            {WINDOWS.map((w) => (
              <button
                key={w.h}
                type="button"
                onClick={() => set({ windowHours: w.h })}
                className={clsx("rounded-lg px-3 py-1.5 text-sm transition", value.windowHours === w.h ? "chip-on" : "chip")}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label>Auto-refresh</Label>
          <div className="flex flex-wrap gap-1.5">
            {REFRESH.map((r) => (
              <button
                key={r.h}
                type="button"
                onClick={() => set({ autoRefreshHours: r.h })}
                className={clsx("rounded-lg px-3 py-1.5 text-sm transition", value.autoRefreshHours === r.h ? "chip-on" : "chip")}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label hint={`${value.maxPosts} posts / run`}>Number of posts</Label>
          <input
            type="range"
            min={5}
            max={200}
            step={5}
            value={value.maxPosts}
            onChange={(e) => set({ maxPosts: Number(e.target.value) })}
            className="w-full"
            aria-label="Number of posts per run"
          />
        </div>
        <div>
          <Label hint={`≥ ${value.minScore} / 100`}>Minimum intent score</Label>
          <input
            type="range"
            min={0}
            max={90}
            step={5}
            value={value.minScore}
            onChange={(e) => set({ minScore: Number(e.target.value) })}
            className="w-full"
            aria-label="Minimum intent score"
          />
        </div>
      </div>
    </div>
  );
}
