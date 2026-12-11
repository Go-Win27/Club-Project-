"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { firstError, type ApiSuccess } from "@/lib/api";
import { cn } from "@/lib/cn";
import { onboardPath, sitePaths } from "@/lib/site";
import { platformApi } from "@/lib/super-admin";
import { Button, Field, Sheet, Textarea } from "@/components/ui";

type PartnershipRow = {
  id: number;
  name: string;
  email: string;
  phone: string;
  club_name: string;
  college_name: string;
  social_url?: string | null;
  status: string;
  notes?: string | null;
  invite_code?: string | null;
  created_at?: string | null;
};

type ListPayload = {
  items: PartnershipRow[];
  counts: Record<string, number>;
};

const FILTERS = [
  { id: "pending", label: "Pending" },
  { id: "invite_sent", label: "Invite sent" },
  { id: "onboarded", label: "Onboarded" },
  { id: "rejected", label: "Rejected" },
  { id: "all", label: "All" },
];

export default function SuperAdminPartnershipsPage() {
  const [status, setStatus] = useState("pending");
  const [data, setData] = useState<ListPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [actingId, setActingId] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [rejectTarget, setRejectTarget] = useState<PartnershipRow | null>(null);
  const [rejectNotes, setRejectNotes] = useState("");

  const load = useCallback((filter: string) => {
    startTransition(() => {
      void platformApi<ApiSuccess<ListPayload>>(
        `/platform/partnership-requests?status=${encodeURIComponent(filter)}`,
      )
        .then((res) => {
          setData(res.data);
          setError(null);
        })
        .catch((err) => setError(firstError(err)));
    });
  }, []);

  useEffect(() => {
    load(status);
  }, [load, status]);

  async function invite(id: number) {
    setActingId(id);
    setError(null);
    setToast(null);
    try {
      const res = await platformApi<ApiSuccess<PartnershipRow>>(`/platform/partnership-requests/${id}/invite`, {
        method: "POST",
      });
      const code = res.data.invite_code;
      setToast(code ? `Invite emailed. Code: ${code}` : "Invite emailed.");
      load(status);
    } catch (err) {
      setError(firstError(err));
    } finally {
      setActingId(null);
    }
  }

  async function confirmReject() {
    if (!rejectTarget) return;
    setActingId(rejectTarget.id);
    setError(null);
    try {
      await platformApi(`/platform/partnership-requests/${rejectTarget.id}/reject`, {
        method: "POST",
        body: JSON.stringify({ notes: rejectNotes.trim() || null }),
      });
      setRejectTarget(null);
      setRejectNotes("");
      setToast("Rejection emailed.");
      load(status);
    } catch (err) {
      setError(firstError(err));
    } finally {
      setActingId(null);
    }
  }

  async function copyInvite(code: string) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${onboardPath(code)}`);
      setToast("Onboard link copied.");
    } catch {
      setToast(onboardPath(code));
    }
  }

  const counts = data?.counts ?? {};

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Partnerships</h1>
          <p className="mt-1 text-sm text-muted">
            Approve to email a single-use onboard invite immediately.{" "}
            <Link href={sitePaths.partnership} className="font-semibold text-primary hover:underline">
              Public form
            </Link>
          </p>
        </div>
        <Button type="button" variant="secondary" disabled={pending} onClick={() => load(status)}>
          {pending ? "Refreshing…" : "Refresh"}
        </Button>
      </header>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(["pending", "invite_sent", "onboarded", "rejected"] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatus(key)}
            className={cn(
              "rounded-xl border px-3 py-3 text-left transition",
              status === key ? "border-primary bg-primary/5" : "border-line bg-surface",
            )}
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
              {key.replace("_", " ")}
            </p>
            <p className="mt-1.5 text-xl font-extrabold tabular-nums text-ink">{counts[key] ?? 0}</p>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setStatus(f.id)}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-[13px] font-bold transition",
              status === f.id ? "bg-primary text-white" : "bg-surface text-muted ring-1 ring-line hover:text-ink",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}
      {toast ? (
        <p className="rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-semibold text-ink">{toast}</p>
      ) : null}

      {!data?.items?.length ? (
        <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-8 text-sm text-muted">
          No requests in this filter.
        </p>
      ) : (
        <ul className="space-y-3">
          {data.items.map((row) => {
            const open = expandedId === row.id;
            return (
              <li key={row.id} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => setExpandedId(open ? null : row.id)}
                  >
                    <p className="font-extrabold text-ink">{row.club_name}</p>
                    <p className="mt-0.5 text-sm text-muted">{row.college_name}</p>
                    <p className="mt-2 text-sm text-ink">
                      {row.name} · {row.email} · {row.phone}
                    </p>
                    <p className="mt-2 text-[12px] font-semibold uppercase tracking-wide text-muted">
                      {row.status}
                      {row.invite_code ? ` · ${row.invite_code}` : ""}
                      {row.created_at ? ` · ${new Date(row.created_at).toLocaleString()}` : ""}
                    </p>
                  </button>
                  <div className="flex flex-wrap gap-2 sm:justify-end">
                    {(row.status === "pending" || row.status === "invite_sent") && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={actingId === row.id}
                        onClick={() => void invite(row.id)}
                      >
                        {actingId === row.id
                          ? "Sending…"
                          : row.status === "invite_sent"
                            ? "Resend invite"
                            : "Approve & send"}
                      </Button>
                    )}
                    {row.invite_code ? (
                      <Button type="button" size="sm" variant="secondary" onClick={() => void copyInvite(row.invite_code!)}>
                        Copy link
                      </Button>
                    ) : null}
                    {row.status !== "onboarded" && row.status !== "rejected" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        disabled={actingId === row.id}
                        onClick={() => {
                          setRejectTarget(row);
                          setRejectNotes("");
                        }}
                      >
                        Reject
                      </Button>
                    )}
                  </div>
                </div>
                {open ? (
                  <div className="mt-4 space-y-2 border-t border-line pt-4 text-sm text-muted">
                    {row.social_url ? (
                      <p>
                        Social:{" "}
                        <a href={row.social_url} target="_blank" rel="noreferrer" className="font-semibold text-primary">
                          {row.social_url}
                        </a>
                      </p>
                    ) : null}
                    {row.notes ? <p>Notes: {row.notes}</p> : null}
                    <p>
                      Email:{" "}
                      <a href={`mailto:${row.email}`} className="font-semibold text-primary">
                        {row.email}
                      </a>
                    </p>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <Sheet
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title="Reject partnership"
        subtitle={rejectTarget ? rejectTarget.club_name : undefined}
        footer={
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={actingId === rejectTarget?.id}
              onClick={() => void confirmReject()}
            >
              {actingId === rejectTarget?.id ? "Rejecting…" : "Reject & email"}
            </Button>
          </div>
        }
      >
        <Field label="Note to the club (optional)">
          <Textarea
            value={rejectNotes}
            onChange={(e) => setRejectNotes(e.target.value)}
            rows={4}
            placeholder="Shown in the rejection email"
          />
        </Field>
      </Sheet>
    </div>
  );
}
