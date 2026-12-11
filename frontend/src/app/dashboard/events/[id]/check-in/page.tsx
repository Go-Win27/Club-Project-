"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { eventApi, firstError, type Registration } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { useEventWorkspace } from "@/components/events/EventWorkspace";
import { eventPath } from "@/lib/event-nav";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  ListRow,
  Panel,
  SearchInput,
  StatCard,
  Tabs,
  Toast,
} from "@/components/ui";
import { IconAttendance, IconCheck, IconQr, IconTickets } from "@/components/icons";

type AttendeeFilter = "all" | "in" | "waiting";

export default function CheckInPage() {
  const { id } = useParams<{ id: string }>();
  const { token, club } = useAuthStore();
  const { event, reload } = useEventWorkspace();
  const [code, setCode] = useState("");
  const [result, setResult] = useState<Registration | null>(null);
  const [resultTone, setResultTone] = useState<"success" | "warning">("success");
  const [attendees, setAttendees] = useState<Registration[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<AttendeeFilter>("all");
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const submitLock = useRef(false);
  const lastScanRef = useRef<{ value: string; at: number }>({ value: "", at: 0 });

  const loadAttendees = useCallback(async (opts?: { quiet?: boolean }) => {
    if (!token || !club) return;
    try {
      const collected: Registration[] = [];
      let page = 1;
      let last = 1;
      do {
        const res = await eventApi.registrations(
          token,
          club.id,
          Number(id),
          `?status=confirmed&page=${page}`,
        );
        collected.push(...(res.data.items ?? []));
        last = res.data.meta.last_page;
        page += 1;
      } while (page <= last);
      setAttendees(collected);
    } catch (err) {
      if (!opts?.quiet) {
        const msg = firstError(err);
        if (msg) setError(msg);
      }
    } finally {
      if (!opts?.quiet) setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, id]);

  useEffect(() => {
    void (async () => {
      try {
        await reload();
      } catch {
        /* workspace handles empty event */
      }
      await loadAttendees();
    })();
  }, [reload, loadAttendees]);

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

  async function checkIn(raw: string, fromScan = false) {
    const value = raw.trim();
    if (!token || !club || !value || submitLock.current) return;

    if (fromScan) {
      const now = Date.now();
      if (lastScanRef.current.value === value && now - lastScanRef.current.at < 3500) return;
      lastScanRef.current = { value, at: now };
    }

    submitLock.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const res = await eventApi.checkIn(token, club.id, Number(id), value);
      const already = (res.message ?? "").toLowerCase().includes("already");
      setResult(res.data);
      setResultTone(already ? "warning" : "success");
      setMessage(res.message ?? (already ? "Already checked in." : "Checked in."));
      setCode("");
      await loadAttendees({ quiet: true });
      await reload();
      if (fromScan) setScanning(false);
      else window.setTimeout(() => inputRef.current?.focus(), 50);
    } catch (err) {
      setError(firstError(err));
      setResult(null);
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  const onScanCheckIn = useEffectEvent((decoded: string) => {
    void checkIn(decoded, true);
  });

  useEffect(() => {
    if (!scanning) return;

    let scanner: { stop: () => Promise<unknown> } | null = null;
    let cancelled = false;

    (async () => {
      const { Html5Qrcode } = await import("html5-qrcode");
      if (cancelled) return;
      const instance = new Html5Qrcode("qr-reader");
      scanner = instance;
      await instance.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decoded: string) => {
          onScanCheckIn(decoded);
        },
        () => undefined,
      );
    })().catch((err) => {
      if (!cancelled) {
        setError(typeof err === "string" ? err : "Camera could not start. Check permissions.");
        setScanning(false);
      }
    });

    return () => {
      cancelled = true;
      scanner?.stop().catch(() => undefined);
    };
  }, [scanning]);

  const listChecked = attendees.filter((r) => r.checked_in_at).length;
  // Prefer live confirmed list once loaded; fall back to event aggregates from the API.
  const confirmed = loading ? (event?.confirmed_count ?? 0) : attendees.length;
  const checkedIn = loading ? (event?.checked_in_count ?? 0) : listChecked;
  const waiting = Math.max(confirmed - checkedIn, 0);
  const rate = confirmed > 0 ? Math.round((checkedIn / confirmed) * 100) : 0;

  const recentCheckIns = (() => {
    const byTime = attendees
      .filter((r) => r.checked_in_at)
      .sort((a, b) => new Date(b.checked_in_at!).getTime() - new Date(a.checked_in_at!).getTime());

    if (result?.id) {
      const without = byTime.filter((r) => r.id !== result.id);
      return [result, ...without].slice(0, 6);
    }
    return byTime.slice(0, 6);
  })();

  const latest = recentCheckIns[0] ?? null;
  const latestIsLive = Boolean(result && latest && result.id === latest.id);

  const filtered = attendees.filter((row) => {
    if (filter === "in" && !row.checked_in_at) return false;
    if (filter === "waiting" && row.checked_in_at) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      row.name.toLowerCase().includes(q) ||
      row.email.toLowerCase().includes(q) ||
      (row.ticket_code ?? "").toLowerCase().includes(q)
    );
  });

  const sorted = [...filtered].sort((a, b) => {
    const aIn = a.checked_in_at ? 1 : 0;
    const bIn = b.checked_in_at ? 1 : 0;
    if (aIn !== bIn) return filter === "waiting" ? aIn - bIn : bIn - aIn;
    if (a.checked_in_at && b.checked_in_at) {
      return new Date(b.checked_in_at).getTime() - new Date(a.checked_in_at).getTime();
    }
    return a.name.localeCompare(b.name);
  });

  return (
    <main className="animate-rise page-main page-stack">
      <Toast message={error} tone="danger" />
      <Toast message={message} tone={resultTone === "warning" ? "warning" : "success"} />

      {event?.status === "cancelled" ? (
        <div className="rounded-xl border border-danger/20 bg-red-50 px-4 py-3 text-[13px] font-medium text-danger">
          This event is cancelled. Check-in is closed.
        </div>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Checked in" value={checkedIn} caption={`${rate}% of confirmed`} />
        <StatCard label="Waiting" value={waiting} caption="Still at the door" emphasize={waiting > 0} />
        <StatCard label="Confirmed" value={confirmed} caption="Ready to attend" />
      </section>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <div className="space-y-4">
          <Panel
            title="Door check-in"
            subtitle="Scan a ticket QR or type the code"
            action={
              <Button
                size="sm"
                variant={scanning ? "danger" : "primary"}
                onClick={() => setScanning((v) => !v)}
                disabled={submitting}
              >
                <IconQr size={15} />
                {scanning ? "Stop camera" : "Scan QR"}
              </Button>
            }
          >
            {scanning ? (
              <div className="mb-4 overflow-hidden rounded-2xl border border-line bg-ink/95">
                <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-white/70">
                    Point at ticket QR
                  </p>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-emerald-300">
                    <span className="h-1.5 w-1.5 animate-live-breathe rounded-full bg-emerald-400" />
                    Live
                  </span>
                </div>
                <div id="qr-reader" className="checkin-scanner mx-auto max-w-md overflow-hidden" />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setScanning(true)}
                className="mb-4 flex w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line bg-canvas/70 px-5 py-10 text-center transition hover:border-primary/30 hover:bg-primary-soft/40"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <IconQr size={22} />
                </span>
                <div>
                  <p className="text-sm font-extrabold tracking-tight text-ink">Open camera scanner</p>
                  <p className="mt-1 text-[13px] text-muted">Best for door staff on a phone</p>
                </div>
              </button>
            )}

            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void checkIn(code);
              }}
            >
              <Field label="Ticket code" hint="Accepts SC-… codes or ticket links">
                <Input
                  ref={inputRef}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="SC-XXXXXXXX"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  disabled={submitting}
                  className="font-mono tracking-wide"
                />
              </Field>
              <div className="flex flex-wrap gap-2.5">
                <Button type="submit" loading={submitting} disabled={!code.trim() || submitting} className="min-w-36">
                  {submitting ? "Checking…" : "Mark check-in"}
                </Button>
                <Button href={eventPath(id, "/attendance")} variant="secondary">
                  <IconAttendance size={15} />
                  Attendance log
                </Button>
              </div>
            </form>
          </Panel>

          <Panel
            title="Recent check-in"
            subtitle={
              latest
                ? latestIsLive
                  ? resultTone === "warning"
                    ? "Already through the door"
                    : "Just scanned"
                  : "Latest people through the door"
                : "Scans will show up here"
            }
            count={recentCheckIns.length || undefined}
            countTone="primary"
            bodyClassName="p-0"
          >
            {loading && !latest ? (
              <div className="space-y-0 divide-y divide-line">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3.5 px-5 py-3.5">
                    <div className="h-10 w-10 animate-pulse rounded-full bg-line/80" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="h-3.5 w-40 animate-pulse rounded bg-line/80" />
                      <div className="h-3 w-28 animate-pulse rounded bg-line/60" />
                    </div>
                  </div>
                ))}
              </div>
            ) : !latest ? (
              <div className="px-5 py-10 text-center">
                <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <IconCheck size={18} />
                </span>
                <p className="text-sm font-extrabold tracking-tight text-ink">No check-ins yet</p>
                <p className="mx-auto mt-1 max-w-xs text-[13px] leading-relaxed text-muted">
                  Scan a ticket or enter a code — the last guest will appear here.
                </p>
              </div>
            ) : (
              <div>
                <div
                  className={cn(
                    "border-b border-line/80 px-5 py-4",
                    latestIsLive && resultTone === "success" && "bg-emerald-500/[0.06]",
                    latestIsLive && resultTone === "warning" && "bg-amber-500/[0.08]",
                  )}
                >
                  <div className="flex items-start gap-3.5">
                    <span
                      className={cn(
                        "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                        latestIsLive && resultTone === "warning"
                          ? "bg-amber-500/15 text-amber-700"
                          : "bg-emerald-500/15 text-emerald-700",
                      )}
                    >
                      <IconCheck size={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={cn(
                            "text-[11px] font-bold uppercase tracking-[0.12em]",
                            latestIsLive && resultTone === "warning" ? "text-amber-700" : "text-emerald-700",
                          )}
                        >
                          {latestIsLive && resultTone === "warning" ? "Already checked in" : "Checked in"}
                        </p>
                        {latest.checked_in_at ? (
                          <span className="text-[12px] font-medium text-muted">
                            {formatRelative(latest.checked_in_at)}
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-2 flex items-center gap-3">
                        <Avatar name={latest.name} size="md" />
                        <div className="min-w-0">
                          <p className="truncate text-[17px] font-extrabold tracking-tight text-ink">
                            {latest.name}
                          </p>
                          <p className="mt-0.5 truncate text-sm text-muted">{latest.email}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-muted">
                        <span className="rounded-md bg-white px-2 py-1 font-mono text-[12px] font-semibold text-ink ring-1 ring-line">
                          {latest.ticket_code || "No code"}
                        </span>
                        {latest.ticket_type?.name ? <span>{latest.ticket_type.name}</span> : null}
                      </div>
                    </div>
                  </div>
                </div>

                {recentCheckIns.length > 1 ? (
                  <div className="divide-y divide-line">
                    {recentCheckIns.slice(1).map((row) => (
                      <ListRow
                        key={row.id}
                        leading={<Avatar name={row.name} size="sm" />}
                        title={row.name}
                        subtitle={
                          <span className="inline-flex flex-wrap items-center gap-x-1.5">
                            <span className="font-mono text-[12px]">{row.ticket_code || "No code"}</span>
                            {row.checked_in_at ? (
                              <>
                                <span>·</span>
                                <span>{formatRelative(row.checked_in_at)}</span>
                              </>
                            ) : null}
                          </span>
                        }
                        trailing={<Badge tone="success">In</Badge>}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            )}
          </Panel>
        </div>

        <Panel
          title="Live attendees"
          subtitle={loading ? "Loading confirmed tickets…" : `${checkedIn} of ${confirmed} through the door`}
          count={sorted.length}
          countTone="primary"
          action={
            <Button href={eventPath(id, "/registrations")} variant="ghost" size="sm">
              <IconTickets size={14} />
              All regs
            </Button>
          }
          bodyClassName="p-0"
        >
          <div className="flex flex-col gap-2.5 border-b border-line/80 px-4 py-3 sm:flex-row sm:items-center">
            <Tabs
              variant="bare"
              className="min-w-0 flex-1"
              value={filter}
              onChange={(id) => setFilter(id as AttendeeFilter)}
              items={[
                { id: "all", label: "All", count: attendees.length },
                { id: "in", label: "In", count: checkedIn },
                { id: "waiting", label: "Waiting", count: waiting },
              ]}
            />
            <SearchInput
              className="cu-search w-full sm:w-44"
              placeholder="Search name or code"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search attendees"
            />
          </div>

          {loading ? (
            <div className="space-y-0 divide-y divide-line">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3.5 px-4 py-3.5">
                  <div className="h-10 w-10 animate-pulse rounded-full bg-line/80" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="h-3.5 w-36 animate-pulse rounded bg-line/80" />
                    <div className="h-3 w-24 animate-pulse rounded bg-line/60" />
                  </div>
                </div>
              ))}
            </div>
          ) : sorted.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={<IconQr size={18} />}
                title={attendees.length === 0 ? "No confirmed tickets yet" : "No matching attendees"}
                body={
                  attendees.length === 0
                    ? "Approve registrations first, then check them in at the door."
                    : "Try another filter or clear the search."
                }
                action={attendees.length === 0 ? "View registrations" : undefined}
                href={attendees.length === 0 ? eventPath(id, "/registrations") : undefined}
              />
            </div>
          ) : (
            <div className="divide-y divide-line">
              {sorted.map((row) => (
                <ListRow
                  key={row.id}
                  leading={<Avatar name={row.name} size="sm" />}
                  title={row.name}
                  subtitle={
                    <span className="inline-flex flex-wrap items-center gap-x-1.5">
                      <span className="font-mono text-[12px]">{row.ticket_code || "No code"}</span>
                      {row.ticket_type?.name ? (
                        <>
                          <span>·</span>
                          <span>{row.ticket_type.name}</span>
                        </>
                      ) : null}
                      {row.checked_in_at ? (
                        <>
                          <span>·</span>
                          <span>{formatRelative(row.checked_in_at)}</span>
                        </>
                      ) : null}
                    </span>
                  }
                  trailing={
                    <Badge tone={row.checked_in_at ? "success" : "warning"}>
                      {row.checked_in_at ? "In" : "Waiting"}
                    </Badge>
                  }
                />
              ))}
            </div>
          )}
        </Panel>
      </section>
    </main>
  );
}
