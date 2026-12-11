"use client";

import type { Club, EmailTheme } from "@/lib/api";
import { applyMergeTags, type TemplateType } from "@/lib/templates";
import { LetterDocument } from "@/components/letters/LetterDocument";
import { CertificateDocument } from "@/components/certificates/CertificateDocument";
import { EmailPreview } from "@/components/emails/EmailPreview";
import { ScaledDocPreview, PREVIEW_PAGES } from "@/components/templates/ScaledDocPreview";
import { cn } from "@/lib/cn";

type PreviewProps = {
  type: TemplateType | string;
  subject?: string | null;
  bodyHtml: string;
  vars: Record<string, string>;
  club?: Club | null;
  theme?: EmailTheme | null;
  compact?: boolean;
  className?: string;
  /** Hide sample sponsors on certificate preview when false. */
  showSampleSponsors?: boolean;
  token?: string | null;
  clubId?: number | null;
  templateId?: number | null;
  eventId?: number | null;
};

export function TemplatePreview({
  type,
  subject,
  bodyHtml,
  vars,
  club,
  theme,
  compact,
  className,
  showSampleSponsors = true,
  token,
  clubId,
  templateId,
  eventId,
}: PreviewProps) {
  const body = applyMergeTags(bodyHtml, vars);
  const heading = applyMergeTags(subject ?? "", vars);

  if (type === "email") {
    return (
      <EmailPreview
        club={club}
        subject={subject ?? ""}
        theme={theme}
        bodyHtml={bodyHtml}
        vars={vars}
        compact={compact}
        className={className}
        token={token}
        clubId={clubId}
        templateId={templateId}
        eventId={eventId}
      />
    );
  }

  if (type === "letter") {
    return (
      <div className={cn("tpl-stage", compact && "is-compact", className)}>
        <ScaledDocPreview
          naturalWidth={PREVIEW_PAGES.letter.width}
          naturalHeight={PREVIEW_PAGES.letter.height}
          maxHeight={compact ? 156 : undefined}
          frameClassName="tpl-preview-paper is-a4"
        >
          <LetterDocument
            club={club}
            title={heading}
            bodyHtml={body}
            refNo="SC/PREVIEW/0001"
            facultyName={vars.faculty_name}
            facultyDesignation={vars.faculty_designation}
          />
        </ScaledDocPreview>
      </div>
    );
  }

  return (
    <div className={cn("tpl-stage", compact && "is-compact", className)}>
      <ScaledDocPreview
        naturalWidth={PREVIEW_PAGES.certificate.width}
        naturalHeight={PREVIEW_PAGES.certificate.height}
        maxHeight={compact ? 156 : undefined}
        frameClassName="tpl-preview-paper is-cert"
      >
        <CertificateDocument
          club={club}
          title={heading}
          bodyHtml={body}
          issuedAt={vars.starts_at || "12 Sep 2026"}
          serial="CERT-2026-PREVIEW"
          verifyLabel="Verify on SkillCrunch Campus"
          sponsors={
            showSampleSponsors
              ? [
                  { name: vars.sponsor_name || "Acme Corp" },
                  { name: "Northwind Labs" },
                ]
              : []
          }
          showSponsors={showSampleSponsors}
          landscape
          compact={compact}
        />
      </ScaledDocPreview>
    </div>
  );
}
