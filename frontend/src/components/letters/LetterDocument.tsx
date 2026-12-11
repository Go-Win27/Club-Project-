"use client";

import type { Club } from "@/lib/api";
import { resolveMediaUrl } from "@/lib/media";
import { clubSocialEntries, socialHandle } from "@/lib/socials";
import { cn } from "@/lib/cn";

export type LetterDocumentProps = {
  club?: Club | null;
  title?: string | null;
  bodyHtml: string;
  refNo?: string | null;
  dateLabel?: string | null;
  contactEmail?: string | null;
  website?: string | null;
  facultyName?: string | null;
  facultyDesignation?: string | null;
  status?: string | null;
  decidedAtLabel?: string | null;
  compact?: boolean;
  /** Larger on-screen type for review pages (not PDF-scaled). */
  readable?: boolean;
  className?: string;
};

function ClubMark({ club, compact }: { club?: Club | null; compact?: boolean }) {
  const src = resolveMediaUrl(club?.logo_url);
  return (
    <div className={cn("tpl-letter-mark", compact && "is-compact")}>
      {src ? <img src={src} alt="" /> : (club?.name?.[0] ?? "C").toUpperCase()}
    </div>
  );
}

export function letterRef(clubId?: number | null, letterId?: number | null) {
  if (!clubId || !letterId) return "SC/—/DRAFT";
  return `SC/${clubId}/${String(letterId).padStart(4, "0")}`;
}

export function formatLetterDate(iso?: string | null) {
  if (!iso) {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(new Date());
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(d);
}

/** True when body already starts with a To/recipient block. */
function bodyHasRecipient(html: string) {
  const text = html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .trim()
    .toLowerCase();
  return text.startsWith("to,") || text.startsWith("to ") || /^to\b/.test(text);
}

function letterContactLines(club?: Club | null, contactEmail?: string | null, website?: string | null) {
  const lines: string[] = [];
  const email = (contactEmail ?? club?.contact_email)?.trim();
  const site = (website ?? club?.website)?.trim();
  if (email) lines.push(email);
  if (site) lines.push(site);

  for (const item of clubSocialEntries(club?.socials)) {
    const label = item.id === "twitter" ? "X" : item.label;
    lines.push(`${label}: ${socialHandle(item.value)}`);
  }

  return lines;
}

export function LetterDocument({
  club,
  title,
  bodyHtml,
  refNo,
  dateLabel,
  contactEmail,
  website,
  facultyName,
  facultyDesignation,
  status,
  decidedAtLabel,
  compact,
  readable,
  className,
}: LetterDocumentProps) {
  const contacts = letterContactLines(club, contactEmail, website);
  const showRecipient = !!facultyName && !bodyHasRecipient(bodyHtml || "");
  const signatureSrc = resolveMediaUrl(club?.signature_url);
  const hasSignature = Boolean(signatureSrc);
  const signerName = club?.signature_name?.trim() || "";
  const signerTitle = club?.signature_title?.trim() || "";
  const showStamp = status === "approved" || status === "rejected";

  return (
    <article className={cn("tpl-letter", compact && "is-compact", readable && "is-readable", className)}>
      <header className="tpl-letter-head">
        <div className="tpl-letter-brand">
          <ClubMark club={club} compact={compact} />
          <div className="min-w-0">
            <p className="tpl-letter-club">{club?.name || "Your club"}</p>
            {club?.college_name ? <p className="tpl-letter-college">{club.college_name}</p> : null}
            {club?.tagline ? <p className="tpl-letter-tagline">{club.tagline}</p> : null}
          </div>
        </div>
        <div className="tpl-letter-contact">
          <p className="tpl-letter-kicker">Official correspondence</p>
          {contacts.length > 0 ? (
            contacts.map((item) => (
              <p key={item}>{item}</p>
            ))
          ) : (
            <p>{club?.college_name || "Campus club letter"}</p>
          )}
        </div>
      </header>

      <div className="tpl-letter-meta">
        <p>
          <span>Ref.</span> {refNo || "SC/—/DRAFT"}
        </p>
        <p>
          <span>Date</span> {dateLabel || formatLetterDate()}
        </p>
      </div>

      {showRecipient ? (
        <div className="tpl-letter-to">
          <p>To,</p>
          <p>
            <strong>{facultyName}</strong>
          </p>
          {facultyDesignation ? <p>{facultyDesignation}</p> : null}
          {club?.college_name ? <p>{club.college_name}</p> : null}
        </div>
      ) : null}

      {title ? (
        <p className="tpl-letter-subject">
          <span>Subject:</span> {title}
        </p>
      ) : null}

      <div
        className="tpl-letter-body tpl-prose"
        dangerouslySetInnerHTML={{
          __html: bodyHtml || "<p class='text-muted'>Start writing to preview this letter.</p>",
        }}
      />

      {!compact && hasSignature ? (
        <footer className="tpl-letter-sign">
          <p className="tpl-letter-closing">Yours faithfully,</p>
          <img className="tpl-letter-sign-img" src={signatureSrc ?? undefined} alt="" />
          <div className="tpl-letter-sign-rule" />
          {signerName ? (
            <>
              <p className="tpl-letter-sign-name">{signerName}</p>
              {signerTitle ? <p className="tpl-letter-sign-title">{signerTitle}</p> : null}
              <p className="tpl-letter-sign-for">{club?.name || "the club"}</p>
            </>
          ) : (
            <p className="tpl-letter-sign-name">For {club?.name || "the club"}</p>
          )}
          {club?.college_name ? <p className="tpl-letter-sign-sub">{club.college_name}</p> : null}
        </footer>
      ) : null}

      {!compact && showStamp && facultyName ? (
        <div
          className={cn(
            "tpl-letter-stamp",
            status === "approved" ? "is-approved" : "is-rejected",
          )}
          aria-hidden
        >
          <span className="tpl-letter-stamp-label">{status === "approved" ? "Approved" : "Rejected"}</span>
          <span className="tpl-letter-stamp-by">By</span>
          <span className="tpl-letter-stamp-name">{facultyName}</span>
          {decidedAtLabel ? <span className="tpl-letter-stamp-date">{decidedAtLabel}</span> : null}
        </div>
      ) : null}

      <p className="tpl-letter-foot">
        Generated via SkillCrunch Campus · {refNo || "Draft preview"}
        {status === "approved" && facultyName ? ` · Approved by ${facultyName}` : null}
        {status === "rejected" && facultyName ? ` · Rejected by ${facultyName}` : null}
      </p>
    </article>
  );
}
