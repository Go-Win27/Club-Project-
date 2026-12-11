import type { Club, EmailTheme, EventItem } from "@/lib/api";
import { resolveMediaUrl } from "@/lib/media";
import { sitePaths } from "@/lib/site";

/**
 * Platform UI–aligned email palette.
 * Keep in sync with `backend/config/email_theme.php` defaults
 * (`frontend/src/app/globals.css` tokens: --primary, --canvas, --ink, …).
 */
export const PLATFORM_EMAIL_THEME = {
  accent: "#3d4fb2",
  accentDeep: "#2a378a",
  accentSoft: "#eef0fb",
  canvas: "#f7f8fc",
  surface: "#ffffff",
  ink: "#1a1d2e",
  body: "#3a3f55",
  muted: "#6b7190",
  faint: "#8b91a8",
  line: "#e6e8f2",
  footerBg: "#f0f2f8",
  buttonRadius: "999px",
  cardRadius: "16px",
  badgeRadius: "10px",
} as const;

export const EMAIL_ACCENTS = [
  { id: "campus", label: "Campus", value: PLATFORM_EMAIL_THEME.accent },
  { id: "ink", label: "Ink", value: PLATFORM_EMAIL_THEME.ink },
  { id: "teal", label: "Teal", value: "#0f766e" },
  { id: "amber", label: "Amber", value: "#b45309" },
  { id: "rose", label: "Rose", value: "#be123c" },
] as const;

export const EMAIL_MERGE_TAGS: { id: string; label: string; hint: string }[] = [
  { id: "participant_name", label: "Name", hint: "Recipient first name" },
  { id: "club_name", label: "Club", hint: "Your club name" },
  { id: "event_name", label: "Event", hint: "Event title" },
  { id: "starts_date_label", label: "Date", hint: "e.g. Tuesday, 15 September" },
  { id: "starts_time_label", label: "Time", hint: "e.g. 9:00 pm IST" },
  { id: "venue", label: "Venue", hint: "Where it happens" },
  { id: "event_url", label: "Event link", hint: "Public event URL" },
  { id: "ticket_code", label: "Ticket code", hint: "Guest ticket code" },
  { id: "ticket_url", label: "Ticket link", hint: "Digital ticket URL" },
  { id: "verify_url", label: "Verify link", hint: "Certificate verification URL" },
  { id: "approve_url", label: "Approve link", hint: "Faculty approval URL" },
  { id: "letter_url", label: "Letter link", hint: "Open this letter in Club OS" },
  { id: "google_calendar_url", label: "Google Calendar", hint: "Add to Google Calendar link" },
];

export const emptyEmailTheme = (): EmailTheme => ({
  group: "Custom",
  accent: PLATFORM_EMAIL_THEME.accent,
  eyebrow: "",
  heading: "",
  intro: "",
  body: "",
  cta_label: "",
  cta_url: "",
  secondary_label: "",
  secondary_url: "",
  google_calendar_url: "",
  show_details: false,
});

export function normalizeEmailTheme(theme?: Partial<EmailTheme> | null): EmailTheme {
  const base = emptyEmailTheme();
  if (!theme) return base;
  return {
    group: theme.group ?? base.group,
    accent: hexColor(theme.accent) ?? base.accent,
    eyebrow: theme.eyebrow ?? "",
    heading: theme.heading ?? "",
    intro: theme.intro ?? "",
    body: theme.body ?? "",
    cta_label: theme.cta_label ?? "",
    cta_url: theme.cta_url ?? "",
    secondary_label: theme.secondary_label ?? "",
    secondary_url: theme.secondary_url ?? "",
    google_calendar_url: theme.google_calendar_url ?? "",
    show_details: Boolean(theme.show_details),
  };
}

/** Soft chip fill — keep in sync with EmailBrand::softFor. */
export function softForAccent(accent: string) {
  const hex = hexColor(accent) ?? PLATFORM_EMAIL_THEME.accent;
  if (hex === PLATFORM_EMAIL_THEME.accent) return PLATFORM_EMAIL_THEME.accentSoft;
  return mixHex(hex, "#ffffff", 0.88);
}

/** Chip text color — keep in sync with EmailBrand::deepFor. */
export function deepForAccent(accent: string) {
  const hex = hexColor(accent) ?? PLATFORM_EMAIL_THEME.accent;
  if (hex === PLATFORM_EMAIL_THEME.accent) return PLATFORM_EMAIL_THEME.accentDeep;
  return mixHex(hex, "#000000", 0.28);
}

function mixHex(from: string, toward: string, amount: number) {
  const a = hexColor(from) ?? PLATFORM_EMAIL_THEME.accent;
  const b = hexColor(toward) ?? "#ffffff";
  const t = Math.max(0, Math.min(1, amount));
  const channel = (start: number, end: number) => Math.round(start + (end - start) * t);
  const fr = parseInt(a.slice(1, 3), 16);
  const fg = parseInt(a.slice(3, 5), 16);
  const fb = parseInt(a.slice(5, 7), 16);
  const tr = parseInt(b.slice(1, 3), 16);
  const tg = parseInt(b.slice(3, 5), 16);
  const tb = parseInt(b.slice(5, 7), 16);
  return `#${[channel(fr, tr), channel(fg, tg), channel(fb, tb)]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("")}`;
}

export function hexColor(value?: string | null) {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^#?[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.startsWith("#") ? trimmed.toLowerCase() : `#${trimmed.toLowerCase()}`;
  }
  return null;
}

export function hasEmailTheme(theme?: Partial<EmailTheme> | null) {
  if (!theme) return false;
  return Boolean(
    theme.heading?.trim() ||
      theme.eyebrow?.trim() ||
      theme.intro?.trim() ||
      theme.body?.trim() ||
      theme.cta_label?.trim(),
  );
}

export function compileEmailHtml(theme: EmailTheme) {
  const t = PLATFORM_EMAIL_THEME;
  const accent = hexColor(theme.accent) ?? t.accent;
  const chipSoft = softForAccent(accent);
  const chipDeep = deepForAccent(accent);
  const parts: string[] = [];
  const font = "Arial,Helvetica,sans-serif";

  const eyebrow = theme.eyebrow?.trim();
  if (eyebrow) {
    parts.push(
      `<p style="display:inline-block;margin:0 0 12px 0;padding:4px 10px;font-size:12px;line-height:1.35;font-weight:600;letter-spacing:0.02em;color:${chipDeep};background-color:${chipSoft};border-radius:${t.buttonRadius};font-family:${font};">${inlineHtml(eyebrow)}</p>`,
    );
  }
  if (theme.heading.trim()) {
    parts.push(
      `<h1 style="margin:0;padding:0;font-size:20px;line-height:1.35;font-weight:700;color:${t.ink};letter-spacing:-0.015em;font-family:${font};">${inlineHtml(theme.heading)}</h1>`,
    );
  }
  if (theme.show_details) {
    parts.push(detailsBlock());
    const gcal = theme.google_calendar_url?.trim() || "{{google_calendar_url}}";
    parts.push(googleCalendarButton(gcal, accent));
  } else if (theme.google_calendar_url?.trim()) {
    parts.push(googleCalendarButton(theme.google_calendar_url.trim(), accent));
  }
  if (theme.intro.trim()) {
    parts.push(
      `<p style="margin:20px 0 0 0;font-size:15px;line-height:1.65;color:${t.body};font-family:${font};">${inlineHtml(theme.intro)}</p>`,
    );
  } else if (theme.body.trim()) {
    parts.push(
      `<p style="margin:20px 0 0 0;font-size:15px;line-height:1.65;color:${t.body};font-family:${font};">${inlineHtml(theme.body)}</p>`,
    );
  }
  if (theme.intro.trim() && theme.body.trim() && theme.body !== theme.intro) {
    parts.push(
      `<div style="margin:12px 0 0 0;font-size:15px;line-height:1.65;color:${t.body};font-family:${font};">${blockHtml(theme.body)}</div>`,
    );
  }
  if (theme.cta_label.trim() && theme.cta_url.trim()) {
    const href = escapeHtml(theme.cta_url);
    parts.push(
      `<table role="presentation" border="0" cellspacing="0" cellpadding="0" style="margin:24px 0 0 0;"><tr><td align="center" style="background-color:${accent};border-radius:${t.buttonRadius};"><a href="${href}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;letter-spacing:0.01em;line-height:1.25;color:#ffffff;text-decoration:none;text-align:center;font-family:${font};border-radius:${t.buttonRadius};">${escapeHtml(theme.cta_label)}</a></td></tr></table>`,
    );
  }
  if (theme.secondary_label?.trim() && theme.secondary_url?.trim() && theme.secondary_url.trim() !== theme.cta_url.trim()) {
    const href = escapeHtml(theme.secondary_url);
    const display = escapeHtml(theme.secondary_url.replace(/^https?:\/\//i, "").replace(/\/$/, ""));
    parts.push(
      `<p style="margin:16px 0 0 0;font-size:14px;line-height:1.45;font-family:${font};"><a href="${href}" target="_blank" rel="noopener noreferrer" style="color:${accent};text-decoration:none;font-weight:600;">${escapeHtml(theme.secondary_label)}</a></p>` +
        `<p style="margin:6px 0 0 0;font-size:12px;line-height:1.45;color:${t.faint};font-family:${font};word-break:break-all;"><a href="${href}" target="_blank" rel="noopener noreferrer" style="color:${t.faint};text-decoration:underline;">${display}</a></p>`,
    );
  }

  return parts.join("\n");
}

function detailsBlock() {
  const t = PLATFORM_EMAIL_THEME;
  return (
    `<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="margin:0;width:100%;">` +
    `<tr><td style="padding:20px 0 0 0;border-top:1px solid ${t.line};">` +
    `<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">` +
    `<tr>` +
    `<td width="44" valign="top" style="width:44px;padding:0 14px 0 0;">` +
    `<table width="40" border="0" cellspacing="0" cellpadding="0" style="width:40px;border:1px solid ${t.line};border-radius:8px;overflow:hidden;">` +
    `<tr><td align="center" style="background-color:${t.muted};padding:4px 2px;font-size:8px;font-weight:700;letter-spacing:0.6px;color:#ffffff;line-height:1;">{{starts_month}}</td></tr>` +
    `<tr><td align="center" style="background-color:${t.surface};padding:6px 2px 7px 2px;font-size:16px;font-weight:700;color:${t.ink};line-height:1;">{{starts_day}}</td></tr>` +
    `</table></td>` +
    `<td valign="middle" style="padding:0;">` +
    `<div style="font-size:15px;font-weight:700;color:${t.ink};line-height:1.3;">{{starts_date_label}}</div>` +
    `<div style="margin-top:2px;font-size:13px;color:${t.muted};line-height:1.35;">{{starts_time_label}}</div>` +
    `</td></tr>` +
    `<tr><td colspan="2" style="height:14px;line-height:14px;font-size:0;">&nbsp;</td></tr>` +
    `<tr>` +
    `<td width="44" valign="top" style="width:44px;padding:0 14px 0 0;">` +
    `<table width="40" border="0" cellspacing="0" cellpadding="0" style="width:40px;height:40px;border:1px solid ${t.line};border-radius:8px;">` +
    `<tr><td align="center" valign="middle" height="40" style="height:40px;padding:0;">` +
    `<img src="/email/location-pin.png" width="20" height="20" alt="Location" border="0" style="display:block;width:20px;height:20px;border:0;outline:none;">` +
    `</td></tr></table></td>` +
    `<td valign="middle" style="padding:0;">` +
    `<div style="font-size:15px;font-weight:700;color:${t.ink};line-height:1.3;">{{venue}}</div>` +
    `</td></tr>` +
    `</table></td></tr>` +
    `<tr><td style="padding:20px 0 0 0;border-bottom:1px solid ${t.line};font-size:0;line-height:0;">&nbsp;</td></tr>` +
    `</table>`
  );
}

export function applyMergeTags(html: string, vars: Record<string, string>) {
  let output = html;
  for (const [key, value] of Object.entries(vars)) {
    output = output.replaceAll(`{{${key}}}`, escapeHtml(value));
  }
  output = output.replace(/\{\{[a-z0-9_]+\}\}/gi, "");
  if (!/href="[^"]*calendar\.google\.com/i.test(output)) {
    output = output.replace(/<table\b[^>]*\bdata-sc-gcal="1"[^>]*>[\s\S]*?<\/table>/gi, "");
    output = output.replace(/<!--sc-gcal-start-->[\s\S]*?<!--sc-gcal-end-->/g, "");
  }
  return output;
}

export function previewVars(club?: Club | null, event?: EventItem | null): Record<string, string> {
  const start = event?.starts_at ? new Date(event.starts_at) : new Date("2026-09-15T21:00:00+05:30");
  const end = event?.ends_at ? new Date(event.ends_at) : new Date(start.getTime() + 60 * 60 * 1000);
  const month = start.toLocaleString("en-US", { month: "short" }).toUpperCase();
  const day = String(start.getDate());
  const dateLabel = start.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const timeFmt = (d: Date) =>
    d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase();
  let timeLabel = `${timeFmt(start)} IST`;
  if (end) {
    timeLabel =
      end.toDateString() === start.toDateString()
        ? `${timeFmt(start)} – ${timeFmt(end)} IST`
        : `${timeFmt(start)} – ${end.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, ${timeFmt(end)} IST`;
  }

  const toGcalStamp = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const googleCalendarUrl =
    `https://calendar.google.com/calendar/render?action=TEMPLATE` +
    `&text=${encodeURIComponent(event?.title ?? "Open house")}` +
    `&dates=${toGcalStamp(start)}/${toGcalStamp(end)}` +
    `&details=${encodeURIComponent("Event on SkillCrunch Campus")}` +
    `&location=${encodeURIComponent(event?.venue ?? "Main auditorium")}`;

  return {
    participant_name: "Alex",
    faculty_name: "Dr. Asha Rao",
    faculty_designation: "Faculty advisor",
    club_name: club?.name ?? "Your club",
    club_tagline: club?.tagline ?? "Campus community",
    college_name: club?.college_name ?? "Your college",
    club_url: club?.slug ? sitePaths.club(club.slug) : "#",
    club_website: club?.website ?? "",
    club_logo_url: resolveMediaUrl(club?.logo_url) ?? club?.logo_url ?? "",
    event_name: event?.title ?? "Open house",
    starts_at: start.toLocaleString(),
    starts_month: month,
    starts_day: day,
    starts_date_label: dateLabel,
    starts_time_label: timeLabel,
    venue: event?.venue ?? "Main auditorium",
    event_url: event?.slug ? sitePaths.event(event.slug) : "#",
    ticket_code: "SC-DEMO",
    ticket_url: sitePaths.ticket("SC-DEMO"),
    attend_url: "#",
    verify_url: "/verify/SC-VERIFY-DEMO",
    approve_url: "/approve/demo-token",
    letter_url: `${sitePaths.letters}?letter=1`,
    google_calendar_url: googleCalendarUrl,
  };
}

function googleCalendarButton(url: string, accent: string) {
  const href = escapeHtml(url);
  const radius = PLATFORM_EMAIL_THEME.buttonRadius;
  return (
    `<table role="presentation" border="0" cellspacing="0" cellpadding="0" data-sc-gcal="1" style="margin:16px 0 0 0;">` +
    `<tr><td align="center" style="border-radius:${radius};border:1px solid ${accent};">` +
    `<a href="${href}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:10px 20px;font-size:13px;font-weight:600;letter-spacing:0.01em;line-height:1.25;color:${accent};text-decoration:none;text-align:center;font-family:Arial,Helvetica,sans-serif;border-radius:${radius};">Add to Google Calendar</a>` +
    `</td></tr></table>`
  );
}

export function clubInitials(name?: string | null) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 2);
  const letters = parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
  return letters || "SC";
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inlineHtml(value: string) {
  return escapeHtml(value).replace(/\n/g, "<br>");
}

function blockHtml(value: string) {
  return value
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => `<p style="margin:0 0 10px 0;">${inlineHtml(chunk)}</p>`)
    .join("");
}
