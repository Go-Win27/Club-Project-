"use client";

import Link from "next/link";
import type { ProfileCertificate } from "@/lib/api";
import { CertificateDocument } from "@/components/certificates/CertificateDocument";
import { ScaledDocPreview, PREVIEW_PAGES } from "@/components/templates/ScaledDocPreview";
import { Badge, Button } from "@/components/ui";
import { IconCheck, IconExternal } from "@/components/icons";
import { formatDate } from "@/lib/format";
import { resolveMediaUrl } from "@/lib/media";
import { sitePaths, toAppPath } from "@/lib/site";

export function ProfileCertificateCard({
  certificate,
  manage,
}: {
  certificate: ProfileCertificate;
  manage?: {
    busy?: boolean;
    onTogglePublic?: () => void;
    onDelete?: () => void;
  };
}) {
  const fileUrl = resolveMediaUrl(certificate.file_url);
  const isImage = certificate.file_kind === "image" && fileUrl;
  const verifyHref = certificate.verify_url
    ? certificate.source === "platform"
      ? toAppPath(certificate.verify_url)
      : certificate.verify_url
    : null;
  const eventHref = certificate.event_slug ? sitePaths.event(certificate.event_slug) : null;
  const meta = [certificate.issuer, certificate.issued_at ? formatDate(certificate.issued_at) : ""]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="surface-panel overflow-hidden">
      <div className="grid gap-3 p-3 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] sm:items-center sm:gap-4 sm:p-4">
        <div className="overflow-hidden rounded-xl bg-[#eef0f7] p-1.5">
          {isImage ? (
             
            <img src={fileUrl} alt="" className="aspect-[1.414/1] w-full rounded-lg object-cover" />
          ) : (
            <ScaledDocPreview
              naturalWidth={PREVIEW_PAGES.certificate.width}
              naturalHeight={PREVIEW_PAGES.certificate.height}
              maxHeight={104}
              frameClassName="tpl-preview-paper is-cert"
            >
              <CertificateDocument
                clubName={certificate.club_name || certificate.issuer || "Certificate"}
                clubLogoUrl={certificate.club_logo_url}
                title={certificate.title}
                participantName="You"
                eventName={certificate.title}
                issuedAt={certificate.issued_at ? formatDate(certificate.issued_at) : null}
                serial={certificate.serial || undefined}
                showSponsors={false}
                verified={certificate.verified}
                landscape
              />
            </ScaledDocPreview>
          )}
        </div>

        <div className="flex min-w-0 flex-col justify-center gap-1.5">
          {eventHref ? (
            <Link href={eventHref} className="truncate text-sm font-semibold text-ink hover:text-primary">
              {certificate.title}
            </Link>
          ) : (
            <p className="truncate text-sm font-semibold text-ink">{certificate.title}</p>
          )}
          {meta ? <p className="truncate text-[13px] text-muted">{meta}</p> : null}
          <div className="flex flex-wrap items-center gap-1.5">
            {certificate.verified ? (
              <span className="inline-flex h-6 items-center gap-1 rounded-md bg-emerald-500/12 px-2 text-[11px] font-semibold text-emerald-700">
                <IconCheck size={11} />
                Verified
              </span>
            ) : (
              <Badge tone="muted">Added</Badge>
            )}
            {certificate.serial ? <span className="font-mono text-[11px] text-muted">{certificate.serial}</span> : null}
            {manage && certificate.source === "external" ? (
              <Badge tone={certificate.is_public ? "success" : "muted"}>{certificate.is_public ? "Public" : "Private"}</Badge>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {verifyHref ? (
              <Button href={verifyHref} variant="secondary" size="sm">
                {certificate.source === "platform" ? "Verify" : "Open link"}
                {certificate.source === "external" ? <IconExternal size={12} /> : null}
              </Button>
            ) : null}
            {fileUrl ? (
              <Button href={fileUrl} variant={verifyHref ? "ghost" : "secondary"} size="sm">
                {isImage ? "View" : "PDF"}
              </Button>
            ) : null}
            {manage && certificate.source === "external" ? (
              <>
                {manage.onTogglePublic ? (
                  <Button type="button" variant="ghost" size="sm" disabled={manage.busy} onClick={manage.onTogglePublic}>
                    {certificate.is_public ? "Hide" : "Show on profile"}
                  </Button>
                ) : null}
                {manage.onDelete ? (
                  <Button type="button" variant="danger" size="sm" disabled={manage.busy} onClick={manage.onDelete}>
                    Remove
                  </Button>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}
