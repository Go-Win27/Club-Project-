import type { Club, EmailTheme, Template } from "@/lib/api";
import { compileEmailHtml, emptyEmailTheme } from "@/lib/email-theme";
import { clubSocialEntries, socialHandle, socialHref } from "@/lib/socials";

export type TemplateType = "email" | "letter" | "certificate";

export type MergeTag = {
  key: string;
  label: string;
};

export const TEMPLATE_TYPES: { id: TemplateType; label: string; hint: string }[] = [
  { id: "email", label: "Emails", hint: "Campaigns, reminders, sponsors, and confirmations" },
  { id: "letter", label: "Letters", hint: "Permissions, venue, sponsors, and faculty correspondence" },
  { id: "certificate", label: "Certificates", hint: "Participation, winners, volunteers, and speakers" },
];

export const MERGE_TAGS: Record<TemplateType, MergeTag[]> = {
  email: [
    { key: "participant_name", label: "Name" },
    { key: "event_name", label: "Event" },
    { key: "club_name", label: "Club" },
    { key: "college_name", label: "College" },
    { key: "venue", label: "Venue" },
    { key: "starts_at", label: "Date" },
    { key: "ticket_code", label: "Ticket code" },
    { key: "ticket_url", label: "Ticket link" },
    { key: "event_url", label: "Event link" },
    { key: "attend_url", label: "Attendance" },
    { key: "club_url", label: "Club page" },
    { key: "verify_url", label: "Verify link" },
    { key: "approve_url", label: "Approve link" },
    { key: "sponsor_name", label: "Sponsor" },
    { key: "sponsor_names", label: "All sponsors" },
    { key: "sponsors_line", label: "Sponsors line" },
    { key: "faculty_name", label: "Faculty" },
    { key: "club_instagram_url", label: "Instagram link" },
    { key: "club_instagram_handle", label: "Instagram handle" },
    { key: "club_linkedin_url", label: "LinkedIn link" },
    { key: "club_youtube_url", label: "YouTube link" },
    { key: "club_whatsapp_url", label: "WhatsApp link" },
    { key: "club_socials_line", label: "All socials line" },
  ],
  letter: [
    { key: "faculty_name", label: "Faculty" },
    { key: "faculty_designation", label: "Designation" },
    { key: "college_name", label: "College" },
    { key: "club_name", label: "Club" },
    { key: "event_name", label: "Event" },
    { key: "venue", label: "Venue" },
    { key: "starts_at", label: "Date" },
    { key: "sponsor_name", label: "Sponsor" },
    { key: "sponsor_contact_name", label: "Sponsor contact" },
    { key: "sponsors_line", label: "Sponsors line" },
  ],
  certificate: [
    { key: "participant_name", label: "Name" },
    { key: "event_name", label: "Event" },
    { key: "club_name", label: "Club" },
    { key: "college_name", label: "College" },
    { key: "venue", label: "Venue" },
    { key: "starts_at", label: "Date" },
    { key: "date_clause", label: "Date clause" },
    { key: "sponsors_line", label: "Sponsors line" },
    { key: "sponsor_names", label: "All sponsors" },
    { key: "sponsor_name", label: "Primary sponsor" },
  ],
};

export const TYPE_COPY: Record<
  TemplateType,
  { kicker: string; subjectLabel: string; subjectHint: string; bodyHint: string; empty: string }
> = {
  email: {
    kicker: "Email",
    subjectLabel: "Subject",
    subjectHint: "Shown in the inbox. Merge tags work here too.",
    bodyHint: "Fields below become the branded email body with action buttons.",
    empty: "No email templates yet. Start from a branded draft.",
  },
  letter: {
    kicker: "Letter",
    subjectLabel: "Subject line",
    subjectHint: "Printed under the club letterhead.",
    bodyHint: "Formal body on club letterhead. Recipients see this in the PDF.",
    empty: "No letter templates yet. Create permission, sponsor, or venue letters.",
  },
  certificate: {
    kicker: "Certificate",
    subjectLabel: "Certificate title",
    subjectHint: "Large heading on the certificate.",
    bodyHint: "Centered on the branded certificate. Sponsors with “show on certificate” appear at the bottom.",
    empty: "No certificate templates yet. Add participation, winner, or volunteer designs.",
  },
};

export function blankTheme(): EmailTheme {
  return {
    ...emptyEmailTheme(),
    group: "Events",
    heading: "{{event_name}}",
    intro: "Hi {{participant_name}},",
    body: "{{club_name}} has an update for you.",
    cta_label: "Open event",
    cta_url: "{{event_url}}",
    show_details: true,
  };
}

export function starterName(type: TemplateType) {
  if (type === "email") return "Untitled email";
  if (type === "letter") return "Untitled letter";
  return "Untitled certificate";
}

export function starterSubject(type: TemplateType) {
  if (type === "email") return "{{event_name}} from {{club_name}}";
  if (type === "letter") return "Permission to organise {{event_name}}";
  return "Certificate of Participation";
}

export function starterBody(type: TemplateType) {
  if (type === "email") return compileEmailHtml(blankTheme());
  if (type === "letter") {
    return [
      `<p>To,<br><strong>{{faculty_name}}</strong><br>{{faculty_designation}}<br>{{college_name}}</p>`,
      `<p>Respected Sir/Madam,</p>`,
      `<p>I write on behalf of <strong>{{club_name}}</strong> to request permission to organise <strong>{{event_name}}</strong>.</p>`,
      `<p><strong>Proposed details</strong><br>Date &amp; time: {{starts_at}}<br>Venue: {{venue}}</p>`,
      `<p>The event will be conducted under the club code of conduct and all applicable campus guidelines. We request your kind approval.</p>`,
      `<p>Thanking you,</p>`,
    ].join("");
  }
  return [
    `<p style="margin:0 0 8px 0;font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#6b7190;font-weight:700;">This is to certify that</p>`,
    `<p style="margin:0 0 12px 0;font-size:36px;line-height:1.12;font-weight:800;color:#2a378a;letter-spacing:-0.02em;">{{participant_name}}</p>`,
    `<p style="margin:0 auto;max-width:40rem;font-size:15px;line-height:1.55;color:#1a1d2e;">has successfully participated in <strong>{{event_name}}</strong>, organised by <strong>{{club_name}}</strong>{{date_clause}}.</p>`,
  ].join("");
}

export function blankTemplate(type: TemplateType): Pick<Template, "type" | "name" | "subject" | "body_html" | "is_default" | "theme"> {
  const theme = type === "email" ? blankTheme() : null;
  return {
    type,
    name: starterName(type),
    subject: starterSubject(type),
    body_html: starterBody(type),
    theme,
    is_default: false,
  };
}

export function sampleVars(club?: Club | null): Record<string, string> {
  const start = new Date("2026-09-12T10:00:00+05:30");
  const end = new Date("2026-09-12T17:00:00+05:30");
  const toGcalStamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const clubName = club?.name || "Your club";
  const eventName = "Campus Hackathon 2026";
  const venue = "Main Auditorium";

  return {
    participant_name: "Aarav Sharma",
    event_name: eventName,
    club_name: clubName,
    college_name: club?.college_name || "Your college",
    club_tagline: club?.tagline || "Student community",
    club_url: "#club",
    venue,
    starts_at: "12 Sep 2026, 10:00 AM",
    starts_month: "SEP",
    starts_day: "12",
    starts_date_label: "Saturday, 12 September",
    starts_time_label: "10:00 am – 5:00 pm IST",
    ticket_code: "SC-HX26",
    ticket_url: "#ticket",
    event_url: "#event",
    attend_url: "#attend",
    qr_url: "#qr",
    verify_url: "#verify",
    approve_url: "#approve",
    google_calendar_url:
      `https://calendar.google.com/calendar/render?action=TEMPLATE` +
      `&text=${encodeURIComponent(eventName)}` +
      `&dates=${toGcalStamp(start)}/${toGcalStamp(end)}` +
      `&location=${encodeURIComponent(venue)}`,
    faculty_name: "Dr. Meera Iyer",
    faculty_designation: "Dean of Student Affairs",
    sponsor_name: "Acme Corp",
    sponsor_names: "Acme Corp, Northwind Labs",
    sponsors_line: "Proudly supported by Acme Corp & Northwind Labs.",
    sponsor_contact_name: "Priya Shah",
    college_clause: club?.college_name ? `, ${club.college_name}` : ", Your college",
    venue_clause: ` at ${venue}`,
    date_clause: " on 12 Sep 2026",
    ...sampleSocialVars(club),
  };
}

/** Club socials for library previews, with sample links so social CTAs stay visible before a club adds its own. */
function sampleSocialVars(club?: Club | null): Record<string, string> {
  const socials = club?.socials ?? {};
  const pick = (network: string, fallback: string) => {
    const value = socials[network]?.trim();
    return value ? socialHref(network, value) : fallback;
  };
  const instagram = socials.instagram?.trim();
  const handle = instagram ? socialHandle(instagram) : "@yourclub";
  const line = clubSocialEntries(socials)
    .map((item) => `${item.label}: ${socialHandle(item.value)}`)
    .join(" · ");

  return {
    club_instagram_url: pick("instagram", "https://instagram.com/yourclub"),
    club_instagram_handle: handle,
    club_linkedin_url: pick("linkedin", "https://www.linkedin.com/company/yourclub"),
    club_youtube_url: pick("youtube", "https://www.youtube.com/@yourclub"),
    club_whatsapp_url: pick("whatsapp", ""),
    club_socials_line: line || "Instagram: @yourclub · LinkedIn: linkedin.com/company/yourclub",
  };
}

export function applyMergeTags(html: string, vars: Record<string, string>) {
  let out = html || "";
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`{{${key}}}`, escapeHtml(value));
  }
  return out.replace(/\{\{[a-z0-9_]+\}\}/gi, "");
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
