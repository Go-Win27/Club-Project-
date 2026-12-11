"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { eventApi, firstError, type Registration } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  SearchInput,
  Tabs,
  Toast,
  statusTone,
} from "@/components/ui";
import { IconCheck, IconChevron, IconClose, IconTickets } from "@/components/icons";
import { useEventWorkspace } from "@/components/events/EventWorkspace";
import { eventPath } from "@/lib/event-nav";
import {
  buildRegistrationsPdfContext,
  downloadRegistrationsListPdf,
} from "@/lib/registrations-pdf";

const STATUS_TABS: { id: string; label: string }[] = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "confirmed", label: "Confirmed" },
  { id: "waitlisted", label: "Waitlisted" },
  { id: "rejected", label: "Rejected" },
  { id: "cancelled", label: "Cancelled" },
];

export default function RegistrationsPage() {
  const { id } = useParams<{ id: string }>();
  const { token, club } = useAuthStore();
  const { event } = useEventWorkspace();
  const [items, setItems] = useState<Registration[]>([]);
  const [meta, setMeta] = useState({ total: 0, current_page: 1, last_page: 1 });
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState<"csv" | "pdf" | null>(null);
  const loadSeq = useRef(0);
  const pageRef = useRef(page);
  const queryRef = useRef(query);
  const statusRef = useRef(status);

  useEffect(() => {
    pageRef.current = page;
    queryRef.current = query;
    statusRef.current = status;
  }, [page, query, status]);

  function detailHref(regId: number) {
    return eventPath(id, `/registrations/${regId}`);
  }

  const load = useCallback(async (nextPage?: number, nextQuery?: string, nextStatus?: string) => {
    if (!token || !club) return;
    const pageToLoad = nextPage ?? pageRef.current;
    const queryToLoad = nextQuery ?? queryRef.current;
    const statusToLoad = nextStatus ?? statusRef.current;
    const seq = ++loadSeq.current;
    try {
      const params = new URLSearchParams();
      if (statusToLoad && statusToLoad !== "all") params.set("status", statusToLoad);
      if (queryToLoad.trim()) params.set("q", queryToLoad.trim());
      params.set("page", String(pageToLoad));
      const res = await eventApi.registrations(token, club.id, Number(id), `?${params}`);
      if (seq !== loadSeq.current) return;
      setItems(res.data.items ?? []);
      setMeta(res.data.meta);
      setSelected([]);
    } catch (err) {
      if (seq !== loadSeq.current) return;
      setError(firstError(err));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, id]);

  useEffect(() => {
    setPage(1);
    // Search is submit-driven; only auto-reload on auth/event/status changes.
    void load(1, queryRef.current, status);
  }, [token, club?.id, id, status, load]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), 2800);
    return () => window.clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(null), 5000);
    return () => window.clearTimeout(timer);
  }, [error]);

  async function bulk(action: "approve" | "reject") {
    if (!token || !club || busy) return;
    const ids = selected.filter((id) => {
      const row = items.find((item) => item.id === id);
      return row ? canDecide(row) : false;
    });
    if (ids.length === 0) return;
    setBusy(true);
    try {
      await eventApi.bulkRegistrations(token, club.id, Number(id), { action, ids });
      setMessage(`${action === "approve" ? "Approved" : "Declined"} ${ids.length} registration(s).`);
      await load();
    } catch (err) {
      setError(firstError(err));
    } finally {
      setBusy(false);
    }
  }

  async function decideOne(row: Registration, action: "approve" | "reject") {
    if (!token || !club || busy || !canDecide(row)) return;
    setBusy(true);
    try {
      if (action === "approve") {
        await eventApi.approve(token, club.id, Number(id), row.id);
      } else {
        await eventApi.reject(token, club.id, Number(id), row.id);
      }
      setMessage(action === "approve" ? `${row.name} approved.` : `${row.name} declined.`);
      await load();
    } catch (err) {
      setError(firstError(err));
    } finally {
      setBusy(false);
    }
  }

  function canDecide(row: Registration) {
    if (event?.status === "cancelled" || event?.status === "completed") return false;
    return row.status === "pending" || row.status === "waitlisted";
  }

  function statusNote(row: Registration) {
    if (event?.status === "cancelled") return "Event cancelled — registration closed";
    if (row.status === "cancelled") return "Registration cancelled — no further actions";
    if (row.status === "rejected") return "Declined — no further actions";
    if (row.status === "confirmed") {
      return row.checked_in_at ? "Confirmed and checked in" : "Confirmed — ready for check-in";
    }
    return null;
  }

  async function fetchAllMatching(): Promise<Registration[]> {
    if (!token || !club) return [];
    const collected: Registration[] = [];
    let current = 1;
    let last = 1;
    do {
      const params = new URLSearchParams();
      if (status !== "all") params.set("status", status);
      if (query.trim()) params.set("q", query.trim());
      params.set("page", String(current));
      const res = await eventApi.registrations(token, club.id, Number(id), `?${params}`);
      collected.push(...(res.data.items ?? []));
      last = res.data.meta.last_page;
      current += 1;
    } while (current <= last);
    return collected;
  }

  async function exportCsv() {
    if (!token || !club || exporting) return;
    setExporting("csv");
    try {
      const blob = await eventApi.exportRegistrations(token, club.id, Number(id));
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `registrations-${id}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setMessage("CSV downloaded.");
    } catch (err) {
      setError(firstError(err));
    } finally {
      setExporting(null);
    }
  }

  async function exportPdf() {
    if (!token || !club || exporting) return;
    setExporting("pdf");
    try {
      const rows = await fetchAllMatching();
      const ctx = await buildRegistrationsPdfContext({
        club,
        eventTitle: event?.title || `Event #${id}`,
        formFields: event?.form_fields,
      });
      await downloadRegistrationsListPdf(rows, ctx, {
        filterLabel:
          [
            status !== "all" ? filterLabel : null,
            query.trim() ? `Search “${query.trim()}”` : null,
          ]
            .filter(Boolean)
            .join(" · ") || undefined,
      });
      setMessage("PDF downloaded.");
    } catch (err) {
      setError(firstError(err) || "Could not generate PDF.");
    } finally {
      setExporting(null);
    }
  }

  function toggleAll(checked: boolean) {
    setSelected(checked ? items.map((row) => row.id) : []);
  }

  function toggleOne(rowId: number, checked: boolean) {
    setSelected((current) => (checked ? [...current, rowId] : current.filter((n) => n !== rowId)));
  }

  const allSelected = items.length > 0 && selected.length === items.length;
  const filterLabel = STATUS_TABS.find((tab) => tab.id === status)?.label ?? "All";
  const selectedActionable = selected.filter((id) => {
    const row = items.find((item) => item.id === id);
    return row ? canDecide(row) : false;
  });
  const eventClosed = event?.status === "cancelled" || event?.status === "completed";

  return (
    <main className="animate-rise page-main page-stack">
      <Toast message={error} tone="danger" />
      <Toast message={message} />

      {event?.status === "cancelled" ? (
        <div className="rounded-xl border border-danger/20 bg-red-50 px-4 py-3 text-[13px] font-medium text-danger">
          This event is cancelled. All registrations are closed — approve and decline are disabled.
        </div>
      ) : null}

      <div className="cu-toolbar">
        <Tabs
          variant="bare"
          className="min-w-0 flex-1"
          value={status}
          onChange={setStatus}
          items={STATUS_TABS}
        />
        <form
          className="w-full sm:w-auto"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            void load(1, query, status);
          }}
        >
          <SearchInput
            className="cu-search w-full sm:w-52"
            placeholder="Search name or email"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search registrations"
          />
        </form>
        <button
          type="button"
          disabled={!!exporting}
          onClick={() => void exportCsv()}
          className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-white px-5 text-[12px] font-semibold tracking-[-0.01em] text-ink shadow-[var(--shadow-sm)] transition hover:border-primary/20 hover:bg-primary-soft hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {exporting === "csv" ? "Exporting…" : "Export CSV"}
        </button>
        <button
          type="button"
          disabled={!!exporting || loading || meta.total === 0}
          onClick={() => void exportPdf()}
          className="inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-primary/25 bg-primary-soft px-5 text-[12px] font-semibold tracking-[-0.01em] text-primary shadow-[var(--shadow-sm)] transition hover:bg-primary hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {exporting === "pdf" ? "Building PDF…" : "Export PDF"}
        </button>
      </div>

      {selected.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/20 bg-primary-soft/60 px-3 py-2.5">
          <p className="mr-auto text-[13px] font-semibold text-ink">
            {selected.length} selected
            {selectedActionable.length > 0 && selectedActionable.length !== selected.length
              ? ` · ${selectedActionable.length} can be decided`
              : null}
          </p>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => setSelected([])}>
            Clear
          </Button>
          {!eventClosed && selectedActionable.length > 0 ? (
            <>
              <Button size="sm" disabled={busy} onClick={() => void bulk("approve")}>
                <IconCheck size={14} />
                Approve
              </Button>
              <Button size="sm" variant="danger" disabled={busy} onClick={() => void bulk("reject")}>
                <IconClose size={14} />
                Decline
              </Button>
            </>
          ) : (
            <p className="text-[12px] font-medium text-muted">
              {eventClosed ? "Event closed — no bulk actions" : "No pending or waitlisted in selection"}
            </p>
          )}
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 px-0.5">
          <p className="text-[13px] text-muted">
            {loading ? "Loading…" : (
              <>
                <span className="font-semibold tabular-nums text-ink">{meta.total}</span>
                {" "}
                {meta.total === 1 ? "registration" : "registrations"}
                {status !== "all" ? (
                  <>
                    {" · "}
                    <span className="capitalize text-ink">{filterLabel.toLowerCase()}</span>
                  </>
                ) : null}
              </>
            )}
          </p>
          <p className="hidden text-[12px] text-muted sm:block">
            {eventClosed
              ? "Cancelled event — decisions closed"
              : "Pending cards have Approve / Decline · select for bulk"}
          </p>
        </div>
      )}

      {!loading && items.length === 0 ? (
        <EmptyState
          icon={<IconTickets size={18} />}
          title={query || status !== "all" ? "No matching registrations" : "No registrations yet"}
          body={
            query || status !== "all"
              ? "Try another filter or clear the search."
              : "Share the public event link to start collecting sign-ups."
          }
        />
      ) : (
        <>
          <div className="flex items-center gap-2 px-0.5">
            <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-muted">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={allSelected}
                onChange={(e) => toggleAll(e.target.checked)}
                aria-label="Select all on this page"
              />
              Select all on page
            </label>
          </div>

          <div className="grid gap-3">
            {items.map((row) => {
              const checked = selected.includes(row.id);
              const actionable = canDecide(row);
              return (
                <article
                  key={row.id}
                  className={cn(
                    "surface-panel overflow-hidden transition",
                    checked && "border-primary/35 shadow-[var(--shadow-sm)]",
                    actionable && "ring-1 ring-amber-500/15",
                  )}
                >
                  <div className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
                    <input
                      type="checkbox"
                      className="mt-2.5 h-4 w-4 shrink-0 accent-primary"
                      checked={checked}
                      onChange={(e) => toggleOne(row.id, e.target.checked)}
                      aria-label={`Select ${row.name}`}
                    />
                    <Link href={detailHref(row.id)} className="min-w-0 flex-1 text-left">
                      <div className="flex items-start gap-3">
                        <Avatar name={row.name} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-[14px] font-semibold text-ink">{row.name}</p>
                            <Badge tone={statusTone(row.status)}>{row.status}</Badge>
                            {row.checked_in_at ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                                <IconCheck size={11} />
                                In
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 truncate text-[13px] text-muted">{row.email}</p>
                          {(row.phone || row.college) && (
                            <p className="mt-0.5 truncate text-[12px] text-muted">
                              {[row.phone, row.college].filter(Boolean).join(" · ")}
                            </p>
                          )}
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-muted">
                            <span className="font-mono text-ink/80">{row.ticket_code || "No ticket"}</span>
                            {row.ticket_type?.name ? (
                              <>
                                <span>·</span>
                                <span>{row.ticket_type.name}</span>
                              </>
                            ) : null}
                            {row.created_at ? (
                              <>
                                <span>·</span>
                                <span>{formatDateTime(row.created_at)}</span>
                              </>
                            ) : null}
                          </div>
                        </div>
                        <IconChevron size={14} className="mt-1 -rotate-90 shrink-0 text-muted/70" />
                      </div>
                    </Link>
                  </div>

                  {actionable ? (
                    <div className="flex flex-wrap gap-2 border-t border-line/80 bg-amber-500/[0.04] px-4 py-3 sm:px-5">
                      <Button
                        size="sm"
                        className="min-w-[7.5rem] flex-1 sm:flex-none"
                        disabled={busy}
                        onClick={() => void decideOne(row, "approve")}
                      >
                        <IconCheck size={14} />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        className="min-w-[7.5rem] flex-1 sm:flex-none"
                        disabled={busy}
                        onClick={() => void decideOne(row, "reject")}
                      >
                        <IconClose size={14} />
                        Decline
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        href={detailHref(row.id)}
                        className="ml-auto"
                      >
                        Details
                      </Button>
                    </div>
                  ) : statusNote(row) ? (
                    <div
                      className={cn(
                        "flex items-center justify-between gap-3 border-t border-line/80 px-4 py-2.5 sm:px-5",
                        (row.status === "cancelled" || row.status === "rejected" || event?.status === "cancelled") &&
                          "bg-red-50/60",
                        row.status === "confirmed" && "bg-canvas/50",
                      )}
                    >
                      <p
                        className={cn(
                          "text-[12px] font-medium",
                          row.status === "cancelled" || row.status === "rejected" || event?.status === "cancelled"
                            ? "text-danger"
                            : "text-muted",
                        )}
                      >
                        {statusNote(row)}
                      </p>
                      <Button size="sm" variant="ghost" href={detailHref(row.id)}>
                        Details
                      </Button>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>

          {meta.last_page > 1 ? (
            <div className="flex items-center justify-between gap-3 text-sm">
              <p className="text-muted">
                Page {meta.current_page} of {meta.last_page}
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1 || loading}
                  onClick={() => {
                    const next = page - 1;
                    setPage(next);
                    void load(next);
                  }}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page >= meta.last_page || loading}
                  onClick={() => {
                    const next = page + 1;
                    setPage(next);
                    void load(next);
                  }}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </main>
  );
}
