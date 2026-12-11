import type { EventLocationType, JoinState } from "@/lib/api";

export const LOCATION_TYPES: { id: EventLocationType; label: string; hint: string }[] = [
  { id: "in_person", label: "In person", hint: "At a venue on or off campus" },
  { id: "online", label: "Online", hint: "Google Meet, Zoom, Teams, YouTube Live…" },
  { id: "hybrid", label: "Hybrid", hint: "A venue and an online link" },
];

export function isOnlineType(type?: EventLocationType | null) {
  return type === "online" || type === "hybrid";
}

/** Mirrors Event::onlinePlatform() on the API so organisers see it while typing. */
export function detectPlatform(url?: string | null): string | null {
  const value = (url ?? "").trim();
  if (!value) return null;
  let host = "";
  try {
    host = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (host.includes("meet.google.")) return "Google Meet";
  if (host.includes("zoom.")) return "Zoom";
  if (host.includes("teams.microsoft.") || host.includes("teams.live.")) return "Microsoft Teams";
  if (host.includes("youtube.") || host.includes("youtu.be")) return "YouTube Live";
  if (host.includes("webex.")) return "Webex";
  if (host.includes("discord.")) return "Discord";
  if (host.includes("jit.si")) return "Jitsi Meet";
  return "Online meeting";
}

export function looksLikeUrl(value: string) {
  return /^https?:\/\/[^\s.]+\.[^\s]+$/i.test(value.trim());
}

/**
 * The API state is a snapshot from when the page loaded — re-derive it from the
 * timestamps so the Join button unlocks (and later locks) without a refresh.
 */
export function liveJoinState(
  state: JoinState | null | undefined,
  opensAt: string | null | undefined,
  closesAt: string | null | undefined,
  now: number,
): JoinState | null {
  if (!state || state === "cancelled" || state === "ended" || state === "no_link") return state ?? null;
  const closes = closesAt ? Date.parse(closesAt) : NaN;
  if (!Number.isNaN(closes) && now > closes) return "ended";
  const opens = opensAt ? Date.parse(opensAt) : NaN;
  if (!Number.isNaN(opens) && now < opens) return "upcoming";
  return "open";
}

/** "2d 4h", "3h 05m", "12m", "less than a minute". */
export function countdown(targetIso: string | null | undefined, now: number) {
  if (!targetIso) return "";
  const ms = Date.parse(targetIso) - now;
  if (Number.isNaN(ms) || ms <= 0) return "";
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return "less than a minute";
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${String(mins).padStart(2, "0")}m`;
  return `${mins}m`;
}

export function formatTime(iso?: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}
