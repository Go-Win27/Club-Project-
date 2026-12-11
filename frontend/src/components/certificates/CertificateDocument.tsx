"use client";

import type { Club, EventSponsor } from "@/lib/api";
import { resolveMediaUrl } from "@/lib/media";
import { cn } from "@/lib/cn";

export type CertificateSponsor = {
  name: string;
  logo_url?: string | null;
  tier_label?: string | null;
};

export type CertificateDocumentProps = {
  club?: Club | null;
  clubName?: string | null;
  collegeName?: string | null;
  clubLogoUrl?: string | null;
  title?: string | null;
  bodyHtml?: string | null;
  /** Plain fallback when body HTML is not available (e.g. verify page). */
  participantName?: string | null;
  eventName?: string | null;
  issuedAt?: string | null;
  serial?: string | null;
  verifyLabel?: string | null;
  sponsors?: Array<CertificateSponsor | EventSponsor> | null;
  showSponsors?: boolean;
  verified?: boolean;
  compact?: boolean;
  landscape?: boolean;
  className?: string;
};

function ClubMark({
  club,
  clubName,
  logoUrl,
}: {
  club?: Club | null;
  clubName?: string | null;
  logoUrl?: string | null;
}) {
  const src = resolveMediaUrl(logoUrl ?? club?.logo_url);
  const initial = (clubName || club?.name || "C")[0]?.toUpperCase() ?? "C";

  if (src) {
    return (
      <div className="tpl-cert-mark has-logo">
        { }
        <img src={src} alt="" />
      </div>
    );
  }

  return (
    <div className="tpl-cert-mark is-fallback" aria-hidden>
      <span>{initial}</span>
    </div>
  );
}

function DefaultBody({
  participantName,
  eventName,
  clubName,
}: {
  participantName?: string | null;
  eventName?: string | null;
  clubName?: string | null;
}) {
  return (
    <div className="tpl-cert-default-body">
      <p className="tpl-cert-kicker">This is to certify that</p>
      <p className="tpl-cert-recipient">{participantName || "Participant"}</p>
      <p className="tpl-cert-statement">
        has successfully participated in <strong>{eventName || "this event"}</strong>
        {clubName ? (
          <>
            , organised by <strong>{clubName}</strong>
          </>
        ) : null}
        .
      </p>
    </div>
  );
}

export function CertificateDocument({
  club,
  clubName,
  collegeName,
  clubLogoUrl,
  title,
  bodyHtml,
  participantName,
  eventName,
  issuedAt,
  serial,
  verifyLabel,
  sponsors,
  showSponsors = true,
  verified,
  compact,
  landscape = true,
  className,
}: CertificateDocumentProps) {
  const name = clubName || club?.name || "Your club";
  const college = collegeName || club?.college_name || null;
  const signatureSrc = resolveMediaUrl(club?.signature_url);
  const signerName = club?.signature_name?.trim() || "";
  const signerTitle = club?.signature_title?.trim() || "";
  const signatoryLabel = signerName || name;
  const visibleSponsors = (sponsors ?? []).filter((s) => Boolean(s?.name));
  const hasBody = Boolean(bodyHtml?.trim());

  return (
    <article
      className={cn(
        "tpl-cert",
        compact && "is-compact",
        landscape && "is-landscape",
        verified && "is-verified",
        className,
      )}
    >
      <div className="tpl-cert-frame">
        <header className="tpl-cert-top">
          <p className="tpl-cert-brand">
            {verified ? "SkillCrunch Campus · Authentic certificate" : "SkillCrunch Campus · Verified certificate"}
          </p>

          <div className="tpl-cert-issuer">
            <ClubMark club={club} clubName={name} logoUrl={clubLogoUrl} />
            <div className="tpl-cert-issuer-text">
              <p className="tpl-cert-club-name">{name}</p>
              {college ? <p className="tpl-cert-college">{college}</p> : null}
            </div>
          </div>
        </header>

        <div className="tpl-cert-main">
          <div className="tpl-cert-ornament" aria-hidden />
          <h3 className="tpl-cert-title">{title || "Certificate of Participation"}</h3>

          <div className="tpl-cert-body">
            {hasBody ? (
              <div className="tpl-prose" dangerouslySetInnerHTML={{ __html: bodyHtml! }} />
            ) : (
              <DefaultBody participantName={participantName} eventName={eventName} clubName={name} />
            )}
          </div>
        </div>

        <footer className="tpl-cert-bottom">
          <div className="tpl-cert-signoff">
            <div className="tpl-cert-signoff-col">
              <p className="tpl-cert-signoff-value">{issuedAt || "Issue date on award"}</p>
              <p className="tpl-cert-signoff-label">Date</p>
            </div>
            <div className="tpl-cert-signoff-col is-sign">
              {signatureSrc ? (
                <img src={signatureSrc} alt="" className="tpl-cert-sign-img" />
              ) : (
                <span className="tpl-cert-sign-line" aria-hidden />
              )}
              <p className="tpl-cert-signoff-value">{signatoryLabel}</p>
              {signerName && signerTitle ? <p className="tpl-cert-signoff-title">{signerTitle}</p> : null}
              <p className="tpl-cert-signoff-label">Authorised signatory</p>
            </div>
          </div>

          {showSponsors && visibleSponsors.length > 0 ? (
            <div className="tpl-cert-sponsors">
              <p className="tpl-cert-sponsors-label">Proudly supported by</p>
              <div className="tpl-cert-sponsors-row">
                {visibleSponsors.map((sponsor) => {
                  const logo = resolveMediaUrl("logo_url" in sponsor ? sponsor.logo_url : null);
                  return (
                    <div key={sponsor.name} className="tpl-cert-sponsor">
                      {logo ? (
                         
                        <img src={logo} alt="" className="tpl-cert-sponsor-logo" />
                      ) : (
                        <span className="tpl-cert-sponsor-name">{sponsor.name}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="tpl-cert-foot">
            <p>{serial || "Serial pending"}</p>
            <p>{verifyLabel || "Verify on SkillCrunch Campus"}</p>
          </div>
        </footer>
      </div>
    </article>
  );
}
