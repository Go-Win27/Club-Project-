"use client";

import { useState, type ReactNode } from "react";
import type { AttendanceRecord } from "@/lib/api";
import { formatDateTime, formatRelative } from "@/lib/format";
import { eventPath } from "@/lib/event-nav";
import { cn } from "@/lib/cn";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ListRow,
  Panel,
  SearchInput,
  Sheet,
  StatCard,
  Tabs,
} from "@/components/ui";
import { IconAttendance, IconCheck, IconExternal, IconQr, IconTickets } from "@/components/icons";

type SourceFilter = "all" | "qr" | "self" | "online";

function sourceLabel(source: string) {
  if (source === "qr_checkin") return "QR check-in";
  if (source === "self_geo_camera") return "On-phone";
  if (source === "online_join") return "Joined online";
  return source.replaceAll("_", " ");
}

function sourceTone(source: string): "primary" | "success" | "muted" {
  if (source === "qr_checkin") return "primary";
  if (source === "self_geo_camera") return "success";
  if (source === "online_join") return "primary";
  return "muted";
}

function isQr(source: string) {
  return source === "qr_checkin";
}

function isSelf(source: string) {
  return source === "self_geo_camera";
}

function isOnline(source: string) {
  return source === "online_join";
}

function shortSource(source: string) {
  if (isQr(source)) return "QR";
  if (isOnline(source)) return "Online";
  return "Self";
}

function mapsUrl(lat: number, lng: number) {
  return `https://www.google.com/maps?q=${lat},${lng}`;
}

export function AttendanceLog({
  rows,
  loading,
  eventId,
  confirmedCount,
  checkedInCount,
}: {
  rows: AttendanceRecord[];
  loading?: boolean;
  eventId: number | string;
  confirmedCount?: number;
  checkedInCount?: number;
}) {
  const [filter, setFilter] = useState<SourceFilter>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<AttendanceRecord | null>(null);

  const qrCount = rows.filter((r) => isQr(r.source)).length;
  const selfCount = rows.filter((r) => isSelf(r.source)).length;
  const onlineCount = rows.filter((r) => isOnline(r.source)).length;
  const withSelfie = rows.filter((r) => r.selfie_url).length;
  const withLocation = rows.filter((r) => r.lat != null && r.lng != null).length;

  const confirmed = confirmedCount ?? 0;
  const checkedIn = checkedInCount ?? rows.length;
  const rate = confirmed > 0 ? Math.round((checkedIn / confirmed) * 100) : 0;

  const q = query.trim().toLowerCase();
  const filtered = rows
    .filter((row) => {
      if (filter === "qr" && !isQr(row.source)) return false;
      if (filter === "self" && !isSelf(row.source)) return false;
      if (filter === "online" && !isOnline(row.source)) return false;
      if (!q) return true;
      return (
        (row.name ?? "").toLowerCase().includes(q) ||
        (row.email ?? "").toLowerCase().includes(q) ||
        (row.ticket_code ?? "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const at = a.marked_at ? new Date(a.marked_at).getTime() : 0;
      const bt = b.marked_at ? new Date(b.marked_at).getTime() : 0;
      return bt - at;
    });

  return (
    <div className="page-stack">
      <section className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Marked"
          value={loading ? "—" : rows.length}
          caption={confirmed > 0 ? `${rate}% of ${confirmed} confirmed` : "Attendance records"}
        />
        <StatCard label="QR door" value={loading ? "—" : qrCount} caption="Staff scanner check-ins" />
        <StatCard
          label="On-phone"
          value={loading ? "—" : selfCount}
          caption={
            withSelfie || withLocation
              ? `${withSelfie} selfie · ${withLocation} with location`
              : "Self check-ins"
          }
          emphasize={selfCount > 0}
        />
      </section>

      <Panel
        title="Attendance log"
        subtitle={
          loading
            ? "Loading attendance…"
            : rows.length
              ? `${filtered.length} shown · tap a person for details`
              : "Check-ins from QR or self-attendance appear here"
        }
        count={loading ? undefined : filtered.length}
        countTone="primary"
        action={
          <Button href={eventPath(eventId, "/check-in")} size="sm">
            <IconQr size={14} />
            Open check-in
          </Button>
        }
        bodyClassName="p-0"
      >
        <div className="flex flex-col gap-2.5 border-b border-line/80 px-4 py-3 sm:flex-row sm:items-center">
          <Tabs
            variant="bare"
            className="min-w-0 flex-1"
            value={filter}
            onChange={(id) => setFilter(id as SourceFilter)}
            items={[
              { id: "all", label: "All", count: rows.length },
              { id: "qr", label: "QR", count: qrCount },
              { id: "self", label: "On-phone", count: selfCount },
              ...(onlineCount ? [{ id: "online", label: "Online", count: onlineCount }] : []),
            ]}
          />
          <SearchInput
            className="cu-search w-full sm:w-48"
            placeholder="Search name or code"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search attendance"
          />
        </div>

        {loading ? (
          <div className="divide-y divide-line">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3.5 px-4 py-3.5">
                <div className="h-10 w-10 animate-pulse rounded-full bg-line/80" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="h-3.5 w-36 animate-pulse rounded bg-line/80" />
                  <div className="h-3 w-28 animate-pulse rounded bg-line/60" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={<IconAttendance size={18} />}
              title={rows.length === 0 ? "No attendance yet" : "No matching records"}
              body={
                rows.length === 0
                  ? "Scan tickets at the door or let guests mark attendance on their phone."
                  : "Try another filter or clear the search."
              }
              action={rows.length === 0 ? "Open check-in" : undefined}
              href={rows.length === 0 ? eventPath(eventId, "/check-in") : undefined}
            />
          </div>
        ) : (
          <div className="divide-y divide-line">
            {filtered.map((row) => {
              const name = row.name || "Unknown guest";
              return (
                <ListRow
                  key={row.id}
                  onClick={() => setSelected(row)}
                  leading={<Avatar src={row.selfie_url ?? undefined} name={name} size="sm" />}
                  title={name}
                  subtitle={
                    <span className="inline-flex flex-wrap items-center gap-x-1.5">
                      <span className="font-mono text-[12px]">{row.ticket_code || "No code"}</span>
                      {row.ticket_type ? (
                        <>
                          <span>·</span>
                          <span>{row.ticket_type}</span>
                        </>
                      ) : null}
                      {row.marked_at ? (
                        <>
                          <span>·</span>
                          <span>{formatRelative(row.marked_at)}</span>
                        </>
                      ) : null}
                    </span>
                  }
                  trailing={
                    <div className="flex items-center gap-2">
                      {row.selfie_url ? (
                        <span className="hidden h-8 w-8 overflow-hidden rounded-lg ring-1 ring-line sm:block">
                          { }
                          <img src={row.selfie_url} alt="" className="h-full w-full object-cover" />
                        </span>
                      ) : null}
                      <Badge tone={sourceTone(row.source)}>{shortSource(row.source)}</Badge>
                    </div>
                  }
                />
              );
            })}
          </div>
        )}
      </Panel>

      <Sheet
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name || "Attendance"}
        subtitle={selected ? sourceLabel(selected.source) : undefined}
        footer={
          selected?.registration_id ? (
            <Button
              href={eventPath(eventId, `/registrations/${selected.registration_id}`)}
              className="w-full"
              variant="secondary"
            >
              <IconTickets size={15} />
              View registration
            </Button>
          ) : null
        }
      >
        {selected ? <AttendanceDetail row={selected} /> : null}
      </Sheet>
    </div>
  );
}

function AttendanceDetail({ row }: { row: AttendanceRecord }) {
  const hasLocation = row.lat != null && row.lng != null;

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3.5">
        <Avatar src={row.selfie_url ?? undefined} name={row.name || "?"} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-extrabold tracking-tight text-ink">
            {row.name || "Unknown guest"}
          </p>
          {row.email ? <p className="mt-0.5 truncate text-sm text-muted">{row.email}</p> : null}
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <Badge tone={sourceTone(row.source)}>{sourceLabel(row.source)}</Badge>
            {row.marked_at ? (
              <span className="text-[13px] text-muted">{formatDateTime(row.marked_at)}</span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        <DetailChip
          label="Ticket"
          value={
            <span className="font-mono text-[13px] font-semibold tracking-wide text-ink">
              {row.ticket_code || "—"}
            </span>
          }
        />
        <DetailChip label="Ticket type" value={row.ticket_type || "General"} />
        <DetailChip
          label="Marked"
          value={row.marked_at ? `${formatRelative(row.marked_at)} · ${formatDateTime(row.marked_at)}` : "—"}
        />
        <DetailChip
          label="Source"
          value={
            <span className="inline-flex items-center gap-1.5">
              {isQr(row.source) ? <IconQr size={14} /> : <IconCheck size={14} />}
              {sourceLabel(row.source)}
            </span>
          }
        />
      </div>

      {row.selfie_url ? (
        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-muted">Selfie</p>
          <div className="overflow-hidden rounded-2xl border border-line bg-canvas">
            { }
            <img
              src={row.selfie_url}
              alt={`Selfie of ${row.name || "attendee"}`}
              className="max-h-72 w-full object-cover"
            />
          </div>
        </div>
      ) : null}

      {hasLocation ? (
        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-muted">Location</p>
          <a
            href={mapsUrl(row.lat!, row.lng!)}
            target="_blank"
            rel="noreferrer"
            className={cn(
              "flex items-center justify-between gap-3 rounded-2xl border border-line bg-canvas px-4 py-3.5",
              "transition hover:border-primary/30 hover:bg-primary-soft/40",
            )}
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">
                {row.lat!.toFixed(5)}, {row.lng!.toFixed(5)}
              </p>
              <p className="mt-0.5 text-[13px] text-muted">
                {row.accuracy != null ? `±${Math.round(row.accuracy)}m accuracy` : "Open in Maps"}
              </p>
            </div>
            <IconExternal size={16} className="shrink-0 text-primary" />
          </a>
        </div>
      ) : null}
    </div>
  );
}

function DetailChip({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-canvas/70 px-3.5 py-3">
      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">{label}</p>
      <div className="mt-1.5 text-sm font-medium text-ink">{value}</div>
    </div>
  );
}
