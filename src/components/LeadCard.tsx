"use client";

import clsx from "clsx";
import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Doc } from "../../convex/_generated/dataModel";
import { PLATFORM_LABEL, timeAgo, type LeadStatus } from "@/lib/meta";

/** The score is what BAGI measured: a reading in the mono face, cool, set large. */
function Reading({ score }: { score: number }) {
  return (
    <div className="w-14 shrink-0 text-right" title={`Buying intent ${score} of 100`}>
      <div className={clsx("measured text-3xl leading-none", score >= 75 ? "text-cool" : score >= 50 ? "text-ink-2" : "text-muted")}>{score}</div>
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-rule" aria-hidden="true">
        <div className={clsx("h-full", score >= 75 ? "bg-cool" : "bg-muted")} style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}

const ACTIONS: { s: LeadStatus; label: string }[] = [
  { s: "saved", label: "Save" },
  { s: "contacted", label: "Contacted" },
  { s: "won", label: "Won" },
  { s: "dismissed", label: "Dismiss" },
];

export function LeadCard({ lead }: { lead: Doc<"leads"> }) {
  const setStatus = useMutation(api.leads.setStatus);
  const [open, setOpen] = useState(false);
  const long = lead.body.length > 280;

  return (
    <article className={clsx("panel p-4 sm:p-5", lead.score >= 75 && "border-rule-2", lead.status === "dismissed" && "opacity-55")}>
      <div className="flex gap-4">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span className="text-ink-2">{PLATFORM_LABEL[lead.platform]}</span>
            {lead.community && <span className="truncate">{lead.community}</span>}
            <time className="measured text-cool" dateTime={new Date(lead.postedAt).toISOString()}>{timeAgo(lead.postedAt)}</time>
            {lead.author &&
              (lead.authorUrl ? (
                <a href={lead.authorUrl} target="_blank" rel="noopener noreferrer" className="text-accent underline decoration-rule-2 hover:decoration-current">
                  {lead.author}
                </a>
              ) : (
                <span className="text-accent">{lead.author}</span>
              ))}
            {lead.budget && <span className="measured rounded-[4px] border border-rule px-1.5 text-cool">{lead.budget}</span>}
            {lead.status !== "new" && <span className="rounded-[4px] bg-accent-soft px-1.5 text-ink">{lead.status}</span>}
          </div>
          <h3 className="max-w-none text-base font-medium leading-snug tracking-normal">
            <a href={lead.url} target="_blank" rel="noopener noreferrer" className="text-ink hover:underline">
              {lead.title}
            </a>
          </h3>
          {lead.body && <p className={clsx("mt-1.5 whitespace-pre-line text-sm leading-relaxed text-ink-2", !open && "line-clamp-3")}>{lead.body}</p>}
          {long && (
            <button onClick={() => setOpen(!open)} className="mt-1 text-sm text-muted underline decoration-rule-2 hover:text-ink">
              {open ? "Show less" : "Show more"}
            </button>
          )}
          {lead.reason && (
            <p className="mt-3 border-l-2 border-rule-2 pl-3 text-sm text-ink">
              <span className="text-muted">Why: </span>
              {lead.reason}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <a href={lead.url} target="_blank" rel="noopener noreferrer" className="btn btn--primary">Open post</a>
            {ACTIONS.map((a) => (
              <button
                key={a.s}
                aria-pressed={lead.status === a.s}
                onClick={() => setStatus({ id: lead._id, status: lead.status === a.s ? "new" : a.s })}
                className="chip"
              >
                {a.label}
              </button>
            ))}
          </div>
        </div>
        <Reading score={lead.score} />
      </div>
    </article>
  );
}
