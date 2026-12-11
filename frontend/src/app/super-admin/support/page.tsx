"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { firstError, type ApiSuccess } from "@/lib/api";
import { cn } from "@/lib/cn";
import { platformApi } from "@/lib/super-admin";
import { Button, Field, Sheet, Textarea } from "@/components/ui";

type TicketRow = {
  id: number;
  name: string;
  email: string;
  subject: string;
  body: string;
  status: string;
  admin_notes?: string | null;
  created_at?: string | null;
};

type ListPayload = {
  items: TicketRow[];
  counts: Record<string, number>;
};

const FILTERS = [
  { id: "open", label: "Open" },
  { id: "replied", label: "Replied" },
  { id: "closed", label: "Closed" },
  { id: "all", label: "All" },
];

export default function SuperAdminSupportPage() {
  const [status, setStatus] = useState("open");
  const [data, setData] = useState<ListPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [replyTarget, setReplyTarget] = useState<TicketRow | null>(null);
  const [replyMessage, setReplyMessage] = useState("");
  const [closeAfter, setCloseAfter] = useState(false);
  const [actingId, setActingId] = useState<number | null>(null);

  const load = useCallback((filter: string) => {
    startTransition(() => {
      void platformApi<ApiSuccess<ListPayload>>(
        `/platform/support-tickets?status=${encodeURIComponent(filter)}`,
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

  async function sendReply() {
    if (!replyTarget) return;
    setActingId(replyTarget.id);
    setError(null);
    try {
      await platformApi(`/platform/support-tickets/${replyTarget.id}/reply`, {
        method: "POST",
        body: JSON.stringify({ message: replyMessage.trim(), close: closeAfter }),
      });
      setReplyTarget(null);
      setReplyMessage("");
      setCloseAfter(false);
      setToast("Reply emailed.");
      load(status);
    } catch (err) {
      setError(firstError(err));
    } finally {
      setActingId(null);
    }
  }

  async function closeTicket(id: number) {
    setActingId(id);
    setError(null);
    try {
      await platformApi(`/platform/support-tickets/${id}/close`, { method: "POST" });
      setToast("Ticket closed.");
      load(status);
    } catch (err) {
      setError(firstError(err));
    } finally {
      setActingId(null);
    }
  }

  const counts = data?.counts ?? {};

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Support inbox</h1>
          <p className="mt-1 text-sm text-muted">Tickets submitted from the public support page.</p>
        </div>
        <Button type="button" variant="secondary" disabled={pending} onClick={() => load(status)}>
          {pending ? "Refreshing…" : "Refresh"}
        </Button>
      </header>

      <div className="grid grid-cols-3 gap-2">
        {(["open", "replied", "closed"] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatus(key)}
            className={cn(
              "rounded-xl border px-3 py-3 text-left",
              status === key ? "border-primary bg-primary/5" : "border-line bg-surface",
            )}
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">{key}</p>
            <p className="mt-1 text-xl font-extrabold tabular-nums text-ink">{counts[key] ?? 0}</p>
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
          No tickets in this filter.
        </p>
      ) : (
        <ul className="space-y-3">
          {data.items.map((row) => (
            <li key={row.id} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="font-extrabold text-ink">{row.subject}</p>
                  <p className="mt-0.5 text-sm text-muted">
                    {row.name} · {row.email}
                  </p>
                  <p className="mt-3 whitespace-pre-wrap text-sm text-ink">{row.body}</p>
                  <p className="mt-2 text-[12px] font-semibold uppercase tracking-wide text-muted">
                    {row.status}
                    {row.created_at ? ` · ${new Date(row.created_at).toLocaleString()}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {row.status !== "closed" ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          setReplyTarget(row);
                          setReplyMessage("");
                          setCloseAfter(false);
                        }}
                      >
                        Reply
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={actingId === row.id}
                        onClick={() => void closeTicket(row.id)}
                      >
                        Close
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={!!replyTarget}
        onClose={() => setReplyTarget(null)}
        title="Reply to ticket"
        subtitle={replyTarget?.subject}
        footer={
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-muted">
              <input
                type="checkbox"
                checked={closeAfter}
                onChange={(e) => setCloseAfter(e.target.checked)}
                className="accent-primary"
              />
              Close after send
            </label>
            <div className="ml-auto flex gap-2">
              <Button type="button" variant="secondary" onClick={() => setReplyTarget(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={!replyMessage.trim() || actingId === replyTarget?.id}
                onClick={() => void sendReply()}
              >
                {actingId === replyTarget?.id ? "Sending…" : "Send reply"}
              </Button>
            </div>
          </div>
        }
      >
        <Field label="Message">
          <Textarea value={replyMessage} onChange={(e) => setReplyMessage(e.target.value)} rows={6} required />
        </Field>
      </Sheet>
    </div>
  );
}
