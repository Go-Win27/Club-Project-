"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { firstError, publicApi, type LetterPublicPreview } from "@/lib/api";
import { PublicChrome } from "@/components/public/PublicChrome";
import { LetterDocument } from "@/components/letters/LetterDocument";
import type { Club } from "@/lib/api";

export default function ApprovePage() {
  const { token } = useParams<{ token: string }>();
  const [preview, setPreview] = useState<LetterPublicPreview | null>(null);
  const [otp, setOtp] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    publicApi
      .letterPreview(token)
      .then((r) => setPreview(r.data))
      .catch((err) => setError(firstError(err)));
  }, [token]);

  const club = useMemo<Club | null>(() => {
    if (!preview) return null;
    return {
      id: 0,
      name: preview.club_name,
      slug: "",
      college_name: preview.college_name,
      tagline: preview.club_tagline,
      contact_email: preview.contact_email,
      website: preview.website,
      socials: preview.socials,
      logo_url: preview.club_logo_url,
      signature_url: preview.club_signature_url,
      signature_name: preview.signature_name,
      signature_title: preview.signature_title,
      status: "active",
    };
  }, [preview]);

  async function decide(e: FormEvent, action: "approve" | "reject") {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await publicApi.letterDecide(token, { otp, action });
      setMessage(res.message ?? (action === "approve" ? "Approved." : "Rejected."));
      setPreview((prev) => (prev ? { ...prev, status: res.data.status, processed: true } : prev));
    } catch (err) {
      setError(firstError(err));
    } finally {
      setBusy(false);
    }
  }

  const locked = !!message || !!preview?.processed;

  return (
    <PublicChrome>
      <main className="mx-auto max-w-3xl px-3 py-6 sm:px-5 sm:py-12">
        <div className="mb-4 max-w-xl sm:mb-6">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary sm:text-[11px]">Faculty approval</p>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-ink sm:text-3xl">Review permission letter</h1>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted sm:mt-2 sm:text-[15px]">
            {preview
              ? `${preview.club_name} requests your approval. Enter the 6-digit code from your email to approve or reject.`
              : "Loading the letter sent for your approval."}
          </p>
        </div>

        {preview ? (
          <div className="overflow-hidden rounded-xl border border-line bg-white shadow-[var(--shadow-sm)] sm:rounded-2xl">
            <LetterDocument
              readable
              club={club}
              title={preview.title}
              bodyHtml={preview.body_html}
              refNo={preview.ref}
              dateLabel={preview.date}
              contactEmail={preview.contact_email}
              website={preview.website}
              facultyName={preview.faculty_name}
              facultyDesignation={preview.faculty_designation}
              status={preview.status}
            />
          </div>
        ) : null}

        <form className="surface-panel mt-4 grid gap-3 p-4 sm:mt-5 sm:p-5">
          <div>
            <p className="text-sm font-extrabold text-ink">One-time approval code</p>
            <p className="mt-0.5 text-xs text-muted">
              Check the email from {preview?.club_name || "the club"}. The code expires in 7 days.
            </p>
          </div>
          <label>
            <span className="field-label">6-digit OTP</span>
            <input
              className="field-input tracking-[0.4em]"
              maxLength={6}
              inputMode="numeric"
              autoComplete="one-time-code"
              value={otp}
              disabled={locked || preview?.expired}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="••••••"
            />
          </label>
          {preview?.expired && !locked ? (
            <p className="text-sm text-amber-700">This code has expired. Ask the club to resend the approval email.</p>
          ) : null}
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          {message ? <p className="text-sm font-semibold text-emerald-700">{message}</p> : null}
          {!locked ? (
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <button
                type="button"
                className="btn-primary"
                disabled={busy || otp.length !== 6 || !!preview?.expired}
                onClick={(e) => decide(e, "approve")}
              >
                {busy ? "Submitting…" : "Approve"}
              </button>
              <button
                type="button"
                className="btn-secondary"
                disabled={busy || otp.length !== 6 || !!preview?.expired}
                onClick={(e) => decide(e, "reject")}
              >
                Reject
              </button>
            </div>
          ) : null}
        </form>
      </main>
    </PublicChrome>
  );
}
