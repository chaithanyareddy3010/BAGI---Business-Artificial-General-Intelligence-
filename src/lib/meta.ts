import type { Doc } from "../../convex/_generated/dataModel";

export type Platform = Doc<"hunts">["platforms"][number];
export type LeadStatus = Doc<"leads">["status"];

export const PLATFORMS: { id: Platform; label: string; note: string; needsKey?: string; glyph: string }[] = [
  { id: "reddit", label: "Reddit", note: "Subreddit posts asking for help", needsKey: "Reddit API or Composio", glyph: "R" },
  { id: "x", label: "X / Twitter", note: "Recent posts (7 days)", needsKey: "X API or Composio", glyph: "X" },
  { id: "web", label: "Open web", note: "LinkedIn, forums, FB groups via AI web search", needsKey: "Anthropic key", glyph: "W" },
  { id: "hackernews", label: "Hacker News", note: "Stories + comments", glyph: "Y" },
  { id: "bluesky", label: "Bluesky", note: "Public post search", glyph: "B" },
  { id: "freelancer", label: "Freelancer", note: "Open projects with budgets", glyph: "F" },
  { id: "mastodon", label: "Mastodon", note: "Hashtag timelines", glyph: "M" },
  { id: "remoteok", label: "RemoteOK", note: "Remote job posts (tech)", glyph: "J" },
];

export const PLATFORM_LABEL = Object.fromEntries(PLATFORMS.map((p) => [p.id, p.label])) as Record<Platform, string>;

export const WINDOWS = [
  { h: 24, label: "24h" },
  { h: 72, label: "3 days" },
  { h: 168, label: "7 days" },
  { h: 336, label: "14 days" },
  { h: 720, label: "30 days" },
  { h: 2160, label: "90 days" },
];

export const REFRESH = [
  { h: 0, label: "Off" },
  { h: 1, label: "Hourly" },
  { h: 6, label: "Every 6h" },
  { h: 12, label: "Every 12h" },
  { h: 24, label: "Daily" },
];

export const EXAMPLES = [
  "I am an architecture firm in Bengaluru doing homes and villas",
  "I am a full-stack developer (Next.js, Node, Postgres)",
  "We are an interior design studio in Dubai",
  "I'm a video editor for YouTubers and podcasts",
  "We run an AI automation agency (n8n, chatbots)",
  "I am a logo and brand identity designer",
];

export function timeAgo(ms: number) {
  const s = Math.max(1, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function windowLabel(h: number) {
  return WINDOWS.find((w) => w.h === h)?.label ?? (h % 24 === 0 ? `${h / 24} days` : `${h}h`);
}
