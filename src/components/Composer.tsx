"use client";

import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { EXAMPLES } from "@/lib/meta";
import { AccessNote, type Me } from "./AccessNote";
import { DEFAULT_SETTINGS, HuntSettings, type Settings } from "./HuntSettings";

const STEPS = [
  ["Understand", "Your line becomes the words buyers use: services, synonyms, places, subreddits, hashtags."],
  ["Hunt", "Every platform you picked is searched in parallel, only inside your time window."],
  ["Judge", "Each post is scored 0 to 100 for buying intent. Sellers, job seekers and noise drop out."],
] as const;

export function Composer({ me, onCreated }: { me: Me | null; onCreated: (id: Id<"hunts">) => void }) {
  const create = useMutation(api.hunts.create);
  const [prompt, setPrompt] = useState("");
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const free = me?.plan === "free";
  const used = free && (me?.freeLeft ?? 0) <= 0;

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const id = await create({ prompt, ...settings, autoRefreshHours: free ? 0 : settings.autoRefreshHours });
      onCreated(id);
    } catch (err) {
      setError(err instanceof ConvexError ? String(err.data) : "Could not start the hunt. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (me && used) {
    return (
      <div className="mx-auto w-full max-w-3xl px-5 py-10 sm:py-16">
        <AccessNote me={me} />
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mx-auto grid w-full max-w-4xl gap-8 px-5 py-10 sm:py-14">
      <div className="grid gap-3">
        <h1 className="text-[clamp(2rem,4vw,3rem)]">Tell BAGI what you do.</h1>
        <p className="lead text-ink-2">
          One line about your business. BAGI finds people publicly asking for exactly that and scores how ready each one is to buy.
        </p>
      </div>

      <div className="grid gap-3">
        <label htmlFor="prompt" className="label">Your business, in one line</label>
        <textarea
          id="prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit();
          }}
          rows={3}
          maxLength={600}
          placeholder="I am an architecture firm in Pune, homes and commercial interiors"
          className="field resize-none text-lg"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5" aria-label="Examples">
            {EXAMPLES.slice(0, 4).map((ex) => (
              <button key={ex} type="button" onClick={() => setPrompt(ex)} className="chip" title={ex}>
                {ex.length > 38 ? ex.slice(0, 36) + "…" : ex}
              </button>
            ))}
          </div>
          <button type="submit" disabled={busy || prompt.trim().length < 3 || !settings.platforms.length} className="btn btn--primary">
            {busy ? "Starting" : free ? "Start my free hunt" : "Start hunting"}
          </button>
        </div>
        {error && <p role="alert" className="text-sm text-bad">{error}</p>}
        {me && <AccessNote me={me} />}
      </div>

      <section className="panel p-5" aria-label="Hunt settings">
        <HuntSettings value={settings} onChange={setSettings} lockRefresh={free} />
      </section>

      <ol className="panels m-0 list-none p-0 sm:grid-cols-3">
        {STEPS.map(([t, d], i) => (
          <li key={t} className="p-4 text-sm text-ink-2">
            <div className="mb-1 flex items-baseline gap-2 text-ink">
              <span className="measured text-cool">{i + 1}</span>
              <span className="font-medium">{t}</span>
            </div>
            {d}
          </li>
        ))}
      </ol>
    </form>
  );
}
