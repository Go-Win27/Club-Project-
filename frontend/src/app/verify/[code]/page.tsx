"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { publicApi, type IssuedCertificate } from "@/lib/api";
import { PublicChrome } from "@/components/public/PublicChrome";
import { Button, EmptyState, Skeleton } from "@/components/ui";
import { IconCertificates, IconCheck, IconCopy, IconExternal } from "@/components/icons";
import { copyText, formatDate } from "@/lib/format";
import { sitePaths, toAppUrl } from "@/lib/site";
import { cn } from "@/lib/cn";

export default function VerifyPage() {
  const params = useParams<{ code: string }>();
  const code = typeof params.code === "string" ? params.code : params.code?.[0];
  const [data, setData] = useState<IssuedCertificate | null>(null);
  const [missing, setMissing] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!code) {
      setMissing(true);
      return;
    }
    let cancelled = false;
    setMissing(false);
    setData(null);
    publicApi
      .certificate(code)
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch(() => {
        if (!cancelled) setMissing(true);
      });
    return () => {
      cancelled = true;
    };
  }, [code]);

  async function copyLink() {
    const url = toAppUrl(data?.verify_url || (typeof window !== "undefined" ? window.location.href : ""));
    if (!(await copyText(url))) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  async function share() {
    const url = toAppUrl(data?.verify_url || (typeof window !== "undefined" ? window.location.href : ""));
    const title = [data?.participant_name, data?.event_name].filter(Boolean).join(" · ");
    if (navigator.share) {
      try {
        await navigator.share({ title: title || "Certificate", url, text: "Verified on SkillCrunch Campus." });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }
    await copyLink();
  }

  return (
    <PublicChrome>
      <main className="mx-auto max-w-xl px-5 py-12 sm:py-16">
        {missing ? (
          <EmptyState
            icon={<IconCertificates size={18} />}
            title="Certificate not found"
            body="This verification link is invalid, expired, or no longer active."
            action="Browse events"
            href={sitePaths.home}
          />
        ) : null}

        {!data && !missing ? (
          <article className="overflow-hidden rounded-[22px] border border-line bg-white shadow-[var(--shadow-md)]">
            <div className="bg-[linear-gradient(145deg,#1e296b_0%,#3d4fb2_100%)] px-6 py-8">
              <Skeleton className="h-3 w-40 bg-white/25" />
              <Skeleton className="mt-4 h-8 w-56 bg-white/30" />
            </div>
            <div className="px-6 py-10 text-center">
              <Skeleton className="mx-auto h-3 w-28" />
              <Skeleton className="mx-auto mt-4 h-8 w-52" />
              <Skeleton className="mx-auto mt-3 h-4 w-40" />
              <p className="mt-6 text-sm text-muted">Checking certificate…</p>
            </div>
          </article>
        ) : null}

        {data ? (
          <article className="animate-rise overflow-hidden rounded-[22px] border border-line bg-white shadow-[var(--shadow-lg)]">
            <div className="relative bg-[linear-gradient(145deg,#1e296b_0%,#3d4fb2_100%)] px-6 py-7 text-white sm:px-8">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/70">
                    Verified by SkillCrunch Campus
                  </p>
                  <p className="mt-2 truncate text-lg font-extrabold tracking-tight">
                    {data.club_name || "Campus certificate"}
                  </p>
                </div>
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white">
                  <IconCertificates size={20} />
                </span>
              </div>
            </div>

            <div className="px-6 py-8 text-center sm:px-10 sm:py-10">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">This certifies that</p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-[2.15rem]">
                {data.participant_name || "Attendee"}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                participated in <span className="font-semibold text-ink">{data.event_name || "this event"}</span>
                {data.club_name ? (
                  <>
                    {" "}
                    with <span className="font-semibold text-ink">{data.club_name}</span>
                  </>
                ) : null}
                .
              </p>

              <div className="mx-auto mt-6 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1.5 text-[12px] font-bold text-emerald-700">
                <IconCheck size={13} />
                Authentic certificate
              </div>
              <p className="mx-auto mt-3 max-w-sm text-[11px] leading-relaxed text-muted sm:text-xs">
                Verification confirms Campus holds an issuance record configured by the organising
                club. This is not an academic degree or government credential.
              </p>

              <dl className="mx-auto mt-7 grid max-w-sm grid-cols-2 gap-3 text-left">
                <Meta label="Serial" value={data.serial} mono />
                <Meta label="Issued" value={data.issued_at ? formatDate(data.issued_at) : "—"} />
              </dl>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
                {data.pdf_url ? (
                  <Button href={data.pdf_url} size="sm">
                    Download PDF
                    <IconExternal size={12} />
                  </Button>
                ) : null}
                <Button type="button" variant="secondary" size="sm" onClick={() => void share()}>
                  {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                  {copied ? "Link copied" : "Share verify link"}
                </Button>
              </div>
            </div>
          </article>
        ) : null}
      </main>
    </PublicChrome>
  );
}

function Meta({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="min-w-0 rounded-2xl bg-canvas px-3.5 py-3">
      <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">{label}</dt>
      <dd className={cn("mt-1 truncate text-[13px] font-semibold text-ink", mono && "font-mono tracking-wide")}>{value}</dd>
    </div>
  );
}
