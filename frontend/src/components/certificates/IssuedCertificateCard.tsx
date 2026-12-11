"use client";

import { useState } from "react";
import type { IssuedCertificate } from "@/lib/api";
import { CertificateDocument } from "@/components/certificates/CertificateDocument";
import { ScaledDocPreview, PREVIEW_PAGES } from "@/components/templates/ScaledDocPreview";
import { Badge, Button } from "@/components/ui";
import { IconCheck, IconCopy, IconExternal } from "@/components/icons";
import { copyText, formatDate, formatRelative } from "@/lib/format";
import { toAppPath, toAppUrl } from "@/lib/site";
import { cn } from "@/lib/cn";

export function IssuedCertificateCard({
  certificate,
  showEvent = true,
}: {
  certificate: IssuedCertificate;
  showEvent?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const name = certificate.participant_name?.trim() || "Attendee";
  const eventName = certificate.event_name?.trim() || "Event";
  const issued = certificate.issued_at ? formatDate(certificate.issued_at) : "";
  const issuedAgo = certificate.issued_at ? formatRelative(certificate.issued_at) : "";
  const verifyHref = certificate.verify_url ? toAppPath(certificate.verify_url) : null;
  const verifyUrl = certificate.verify_url ? toAppUrl(certificate.verify_url) : null;
  const title = certificate.title || certificate.template_name || "Certificate of Participation";
  const meta = [showEvent ? eventName : null, issued || issuedAgo].filter(Boolean).join(" · ");

  async function copyLink() {
    if (!verifyUrl) return;
    const ok = await copyText(verifyUrl);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <article className="grid gap-3 p-3 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] sm:items-center sm:gap-4 sm:p-4">
      <div className="overflow-hidden rounded-xl bg-[#eef0f7] p-1.5">
        <ScaledDocPreview
          naturalWidth={PREVIEW_PAGES.certificate.width}
          naturalHeight={PREVIEW_PAGES.certificate.height}
          maxHeight={104}
          frameClassName="tpl-preview-paper is-cert"
        >
          <CertificateDocument
            clubName={certificate.club_name}
            collegeName={certificate.college_name}
            clubLogoUrl={certificate.club_logo_url}
            title={title}
            participantName={name}
            eventName={eventName}
            issuedAt={issued || null}
            serial={certificate.serial}
            sponsors={certificate.sponsors}
            showSponsors={Boolean(certificate.sponsors?.length)}
            landscape
          />
        </ScaledDocPreview>
      </div>

      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold text-ink">{name}</p>
            <Badge tone="success">Verified</Badge>
          </div>
          <p className="mt-0.5 truncate text-[13px] font-medium text-ink/80">{title}</p>
          {meta ? <p className="mt-0.5 truncate text-[13px] text-muted">{meta}</p> : null}
          <p className="mt-1 font-mono text-[11px] text-muted">{certificate.serial}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {verifyHref ? (
            <Button href={verifyHref} variant="secondary" size="sm">
              Verify
            </Button>
          ) : null}
          {certificate.pdf_url ? (
            <Button href={certificate.pdf_url} size="sm">
              PDF
              <IconExternal size={12} />
            </Button>
          ) : null}
          {verifyUrl ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-w-0 px-3"
              aria-label={copied ? "Verification link copied" : "Copy verification link"}
              onClick={() => void copyLink()}
            >
              {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
              {copied ? "Copied" : "Copy"}
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export function IssuedCertificateList({
  certificates,
  showEvent = true,
  framed = true,
}: {
  certificates: IssuedCertificate[];
  showEvent?: boolean;
  framed?: boolean;
}) {
  return (
    <div className={cn("divide-y divide-line/80", framed && "surface-panel overflow-hidden")}>
      {certificates.map((certificate) => (
        <IssuedCertificateCard
          key={certificate.serial}
          certificate={certificate}
          showEvent={showEvent}
        />
      ))}
    </div>
  );
}
