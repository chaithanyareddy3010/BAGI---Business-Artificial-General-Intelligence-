"use client";

import clsx from "clsx";
import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Doc } from "../../convex/_generated/dataModel";
import { PLATFORM_LABEL, timeAgo, type LeadStatus } from "@/lib/meta";

function ScoreRing({ score }: { score: number }) {
  const r = 18, c = 2 * Math.PI * r;
  const hot = score >= 75;
  return (
    <div className="relative h-12 w-12 shrink-0" title={`Buying intent ${score}/100`}>
      <svg viewBox="0 0 44 44" className={clsx("h-12 w-12 -rotate-90", hot && "drop-shadow-[0_0_8px_rgba(235,238,244,0.55)]")}>
        <circle cx="22" cy="22" r={r} fill="none" stroke="#26262b" strokeWidth="3.5" />
        <circle
          cx="22" cy="22" r={r} fill="none" strokeLinecap="round" strokeWidth="3.5"
          stroke={hot ? "#f2f4f7" : score >= 50 ? "#b9bdc6" : "#6e717a"}
          strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-mono text-sm font-semibold">{score}</span>
    </div>
  );
}

const ACTIONS: { s: LeadStatus; label: string }[] = [
  { s: "saved", label: "Save" },
  { s: "contacted", label: "Contacted" },
  { s: "won", label: "Won" },
  { s: "dismissed", label: "Dismiss" },
];

export function LeadCard({ lead, ownerKey }: { lead: Doc<"leads">; ownerKey: string }) {
  const setStatus = useMutation(api.leads.setStatus);
  const [open, setOpen] = useState(false);
  const long = lead.body.length > 280;

  return (
    <article className={clsx("panel fade-in group p-4 transition hover:border-[#3a3a42] sm:p-5", lead.score >= 75 && "glow", lead.status === "dismissed" && "opacity-50")}>
      <div className="flex gap-4">
        <ScoreRing score={lead.score} />
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-mute">
            <span className="rounded-md bg-steel px-1.5 py-0.5 font-medium text-silver">{PLATFORM_LABEL[lead.platform]}</span>
            {lead.community && <span className="truncate">{lead.community}</span>}
            <span>·</span>
            <span>{timeAgo(lead.postedAt)}</span>
            {lead.author && (
              <>
                <span>·</span>
                {lead.authorUrl ? (
                  <a href={lead.authorUrl} target="_blank" rel="noopener noreferrer" className="hover:text-chrome">{lead.author}</a>
                ) : (
                  <span>{lead.author}</span>
                )}
              </>
            )}
            {lead.budget && <span className="rounded-md border border-silver/30 px-1.5 py-0.5 font-mono text-[11px] text-chrome">{lead.budget}</span>}
            {lead.status !== "new" && <span className="rounded-md bg-chrome/10 px-1.5 py-0.5 text-chrome">{lead.status}</span>}
          </div>
          <a href={lead.url} target="_blank" rel="noopener noreferrer" className="block text-[15px] font-medium leading-snug text-chrome hover:underline">
            {lead.title}
          </a>
          {lead.body && (
            <p className={clsx("mt-1.5 whitespace-pre-line text-sm leading-relaxed text-silver/75", !open && "line-clamp-3")}>{lead.body}</p>
          )}
          {long && (
            <button onClick={() => setOpen(!open)} className="mt-1 text-xs text-mute hover:text-chrome">{open ? "Show less" : "Show more"}</button>
          )}
          {lead.reason && (
            <p className="mt-2.5 flex gap-2 text-xs text-silver">
              <span className="font-mono text-mute">WHY</span>
              <span>{lead.reason}</span>
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <a href={lead.url} target="_blank" rel="noopener noreferrer" className="silver-btn rounded-lg px-3 py-1.5 text-xs font-semibold">Open post ↗</a>
            {ACTIONS.map((a) => (
              <button
                key={a.s}
                onClick={() => setStatus({ ownerKey, id: lead._id, status: lead.status === a.s ? "new" : a.s })}
                className={clsx("rounded-lg px-3 py-1.5 text-xs", lead.status === a.s ? "chip-on" : "ghost-btn")}
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}
