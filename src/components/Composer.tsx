"use client";

import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { EXAMPLES } from "@/lib/meta";
import { DEFAULT_SETTINGS, HuntSettings, type Settings } from "./HuntSettings";

export function Composer({ ownerKey, onCreated }: { ownerKey: string; onCreated: (id: Id<"hunts">) => void }) {
  const create = useMutation(api.hunts.create);
  const [prompt, setPrompt] = useState("");
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const id = await create({ ownerKey, prompt, ...settings });
      onCreated(id);
    } catch (err) {
      setError(err instanceof ConvexError ? String(err.data) : "Could not start the hunt. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="fade-in mx-auto w-full max-w-4xl px-5 py-10 sm:py-16">
      <div className="mb-10 text-center">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-white/[0.03] px-3 py-1 text-xs text-silver">
          <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-chrome" /> Business AGI · always-on client finder
        </div>
        <h1 className="chrome-text text-4xl font-semibold tracking-tight sm:text-6xl">Tell BAGI what you do.</h1>
        <p className="mx-auto mt-4 max-w-2xl text-balance text-silver/80">
          One line about your business. BAGI finds people who are publicly asking for exactly that, across Reddit, X,
          Hacker News, Bluesky, Freelancer, Mastodon and the open web, scores how ready each one is to buy, and keeps
          hunting while you sleep.
        </p>
      </div>

      <div className="glow-input glow rounded-2xl p-2">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
          }}
          rows={3}
          maxLength={600}
          placeholder="I am an architecture firm in Pune, homes and commercial interiors…"
          className="w-full resize-none bg-transparent px-4 py-3 text-lg text-chrome placeholder:text-mute/70 focus:outline-none"
          aria-label="Describe your business"
        />
        <div className="flex flex-wrap items-center justify-between gap-3 px-2 pb-1">
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLES.slice(0, 4).map((ex) => (
              <button key={ex} type="button" onClick={() => setPrompt(ex)} className="chip rounded-full px-3 py-1 text-xs hover:text-white">
                {ex.length > 38 ? ex.slice(0, 36) + "…" : ex}
              </button>
            ))}
          </div>
          <button type="submit" disabled={busy || prompt.trim().length < 3 || !settings.platforms.length} className="silver-btn rounded-xl px-5 py-2.5 text-sm font-semibold">
            {busy ? "Starting…" : "Start hunting →"}
          </button>
        </div>
      </div>
      {error && <p className="mt-3 text-center text-sm text-red-300">{error}</p>}

      <div className="panel mt-8 p-6">
        <HuntSettings value={settings} onChange={setSettings} />
      </div>

      <div className="mt-10 grid gap-4 text-sm text-silver/80 sm:grid-cols-3">
        {[
          ["01 · Understand", "AI turns your line into the words buyers use: services, synonyms, places, subreddits, hashtags."],
          ["02 · Hunt", "Every platform you picked is searched in parallel, only inside your time window."],
          ["03 · Judge", "Each post is scored 0–100 for buying intent. Sellers, job-seekers and noise are dropped."],
        ].map(([t, d]) => (
          <div key={t} className="panel p-4">
            <div className="mb-1 font-mono text-xs tracking-wider text-chrome">{t}</div>
            {d}
          </div>
        ))}
      </div>
    </form>
  );
}
