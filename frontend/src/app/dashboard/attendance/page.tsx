"use client";

import { useEffect, useState } from "react";
import { eventApi, firstError, type AttendanceRecord, type EventItem } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { sitePaths } from "@/lib/site";
import { formatWhen } from "@/lib/format";
import { cn } from "@/lib/cn";
import { AttendanceLog } from "@/components/events/AttendanceLog";
import { Badge, EmptyState, PageHeader, Panel, statusTone, Toast } from "@/components/ui";
import { IconAttendance, IconEvents } from "@/components/icons";

export default function AttendancePage() {
  const { token, club } = useAuthStore();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [rows, setRows] = useState<AttendanceRecord[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !club) return;
    let cancelled = false;
    eventApi
      .list(token, club.id)
      .then((r) => {
        if (cancelled) return;
        const list = r.data;
        setEvents(list);
        setSelected((prev) => {
          if (prev && list.some((ev) => ev.id === prev)) return prev;
          const live = list.find((ev) => ev.is_live);
          return live?.id ?? list[0]?.id ?? null;
        });
      })
      .catch((err) => {
        if (!cancelled) {
          const msg = firstError(err);
          if (msg) setError(msg);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingEvents(false);
      });
    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id]);

  useEffect(() => {
    if (!token || !club || !selected) {
      setRows([]);
      return;
    }
    let cancelled = false;
    eventApi
      .attendance(token, club.id, selected)
      .then((r) => {
        if (!cancelled) setRows(r.data);
      })
      .catch((err) => {
        if (!cancelled) {
          const msg = firstError(err);
          if (msg) setError(msg);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRows(false);
      });
    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, selected]);

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(null), 5000);
    return () => window.clearTimeout(timer);
  }, [error]);

  const active = events.find((ev) => ev.id === selected) ?? null;

  return (
    <>
      <PageHeader
        title="Attendance"
        subtitle="Review door and on-phone check-ins across your events."
      />
      <main className="animate-rise page-main page-stack">
        <Toast message={error} tone="danger" />

        <Panel
          title="Events"
          subtitle={loadingEvents ? "Loading…" : "Pick an event to review attendance"}
          count={loadingEvents ? undefined : events.length}
          countTone="primary"
          bodyClassName="p-0"
        >
          {loadingEvents ? (
            <div className="divide-y divide-line">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3.5 px-5 py-4">
                  <div className="h-10 w-10 animate-pulse rounded-xl bg-line/80" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="h-3.5 w-44 animate-pulse rounded bg-line/80" />
                    <div className="h-3 w-28 animate-pulse rounded bg-line/60" />
                  </div>
                </div>
              ))}
            </div>
          ) : events.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={<IconEvents size={18} />}
                title="No events yet"
                body="Create an event first, then check people in at the door."
                action="Create event"
                href={`${sitePaths.events}/new`}
              />
            </div>
          ) : (
            <div className="divide-y divide-line">
              {events.map((ev) => {
                const activeRow = selected === ev.id;
                const checked = ev.checked_in_count ?? 0;
                const confirmed = ev.confirmed_count ?? 0;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelected(ev.id)}
                    className={cn(
                      "flex w-full items-center gap-3.5 px-5 py-3.5 text-left transition",
                      activeRow ? "bg-primary-soft/50" : "hover:bg-canvas/70",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                        activeRow ? "bg-primary text-white" : "bg-primary-soft text-primary",
                      )}
                    >
                      <IconAttendance size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-ink">{ev.title}</p>
                        <Badge tone={statusTone(ev.status)}>{ev.status}</Badge>
                        {ev.is_live ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-primary">
                            <span className="h-1.5 w-1.5 animate-live-breathe rounded-full bg-primary" />
                            Live
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 truncate text-[13px] text-muted">
                        {formatWhen(ev.starts_at) || "Schedule TBA"}
                        {confirmed > 0 ? ` · ${checked}/${confirmed} in` : null}
                      </p>
                    </div>
                    {activeRow ? (
                      <span className="hidden text-[12px] font-bold uppercase tracking-wide text-primary sm:inline">
                        Viewing
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </Panel>

        {selected && active ? (
          <AttendanceLog
            rows={rows}
            loading={loadingRows}
            eventId={selected}
            confirmedCount={active.confirmed_count}
            checkedInCount={active.checked_in_count}
          />
        ) : !loadingEvents && events.length > 0 ? (
          <EmptyState
            icon={<IconAttendance size={18} />}
            title="Pick an event"
            body="Select an event above to see who has checked in."
          />
        ) : null}
      </main>
    </>
  );
}
