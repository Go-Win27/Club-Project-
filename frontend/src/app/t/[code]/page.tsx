"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useParams } from "next/navigation";
import { firstError, publicApi, qrImage, type Registration } from "@/lib/api";
import { PublicChrome } from "@/components/public/PublicChrome";
import { OnlineJoinCard } from "@/components/events/OnlineJoinCard";
import { Badge, Button, EmptyState, Skeleton, statusTone } from "@/components/ui";
import { IconCheck, IconTickets } from "@/components/icons";
import { formatDateTime, formatWhen } from "@/lib/format";
import { sitePaths, toAppPath } from "@/lib/site";
import { cn } from "@/lib/cn";

export default function TicketPage() {
  const params = useParams<{ code: string }>();
  const code = typeof params.code === "string" ? params.code : params.code?.[0];
  const [ticket, setTicket] = useState<Registration | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!code) {
      setLoading(false);
      setError("Ticket not found.");
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setTicket(null);

    publicApi
      .ticket(code)
      .then((r) => {
        if (!cancelled) setTicket(r.data);
      })
      .catch((err) => {
        if (!cancelled) {
          setTicket(null);
          setError(firstError(err) || "Ticket not found.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [code]);

  if (loading) {
    return (
      <PublicChrome>
        <main className="mx-auto max-w-[24.5rem] px-5 py-10">
          <TicketShell
            header={
              <div className="px-5 py-6">
                <Skeleton className="h-3 w-24 bg-white/25" />
                <Skeleton className="mt-3 h-7 w-48 bg-white/30" />
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <Skeleton className="h-11 rounded-xl bg-white/15" />
                  <Skeleton className="h-11 rounded-xl bg-white/15" />
                </div>
              </div>
            }
          >
            <div className="flex flex-col items-center gap-3 px-5 pb-8 pt-7">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="mt-1 h-[180px] w-[180px] rounded-2xl" />
              <p className="text-[13px] font-semibold text-muted">Loading ticket…</p>
            </div>
          </TicketShell>
        </main>
      </PublicChrome>
    );
  }

  if (!ticket) {
    return (
      <PublicChrome>
        <main className="mx-auto max-w-md px-5 py-12">
          <EmptyState
            icon={<IconTickets size={18} />}
            title="Ticket unavailable"
            body={error || "This ticket link is invalid, expired, or no longer active."}
            action="Browse events"
            href={sitePaths.home}
          />
        </main>
      </PublicChrome>
    );
  }

  const confirmed = ticket.status === "confirmed";
  const checkedIn = Boolean(ticket.checked_in_at);
  const onlineOnly = ticket.event?.location_type === "online";
  const voided = !confirmed;
  const stampLabel =
    ticket.status === "cancelled"
      ? "Cancelled"
      : ticket.status === "rejected"
        ? "Rejected"
        : ticket.status === "pending"
          ? "Pending"
          : ticket.status === "waitlisted"
            ? "Waitlisted"
            : "Invalid";

  return (
    <PublicChrome>
      <main className="animate-rise mx-auto max-w-[24.5rem] px-5 py-10">
        {ticket.online && ticket.ticket_code ? (
          <OnlineJoinCard
            ticketCode={ticket.ticket_code}
            online={ticket.online}
            hybrid={ticket.event?.location_type === "hybrid"}
            className="mb-5"
          />
        ) : null}
        <TicketShell
          header={
            <div className="px-5 pb-6 pt-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/65">
                    {ticket.event?.club?.name || "Event ticket"}
                  </p>
                  <h1 className="mt-1.5 text-[1.5rem] font-extrabold leading-tight tracking-tight">
                    {ticket.event?.title || "Your ticket"}
                  </h1>
                </div>
                <span className="mt-0.5 shrink-0 rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white/95">
                  Admit one
                </span>
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3.5 border-t border-white/15 pt-4">
                <MetaRow
                  label="When"
                  value={ticket.event?.starts_at ? formatWhen(ticket.event.starts_at) : "TBA"}
                />
                <MetaRow label="Where" value={ticket.event?.venue_label || ticket.event?.venue || "Venue TBA"} />
                <MetaRow label="Type" value={ticket.ticket_type?.name || "General"} />
                <MetaRow
                  label="Status"
                  value={ticket.status.replaceAll("_", " ")}
                  tone={confirmed ? "ok" : "bad"}
                />
              </dl>
            </div>
          }
        >
          <div className="px-5 pb-6 pt-6">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">Guest</p>
                <p className="mt-1 truncate text-[1.05rem] font-extrabold tracking-tight text-ink">
                  {ticket.name}
                </p>
                <p className="mt-0.5 truncate text-[13px] text-muted">{ticket.email}</p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                {voided ? (
                  <Badge tone={statusTone(ticket.status)}>{ticket.status.replaceAll("_", " ")}</Badge>
                ) : checkedIn ? (
                  <Badge tone="success">{onlineOnly ? "Joined" : "Checked in"}</Badge>
                ) : (
                  <Badge tone="success">Valid</Badge>
                )}
              </div>
            </div>

            {voided ? (
              <p className="mt-4 text-[12.5px] leading-relaxed text-muted">
                {ticket.status === "cancelled"
                  ? "This registration was cancelled, so it can’t be used for entry."
                  : "This ticket isn’t confirmed yet, so it can’t be used for entry."}
              </p>
            ) : null}

            <div className="relative mt-5 flex flex-col items-center">
              {confirmed && onlineOnly ? null : confirmed && ticket.qr_payload ? (
                <div className="rounded-2xl border border-line bg-white p-3">
                  <img
                    src={qrImage(ticket.qr_payload, 188)}
                    alt={`QR for ${ticket.name}`}
                    className="h-[188px] w-[188px]"
                  />
                </div>
              ) : (
                <div className="relative flex h-[188px] w-[188px] items-center justify-center rounded-2xl border border-dashed border-line bg-canvas">
                  <IconTickets size={28} className="text-muted/35" />
                  <div className="ticket-pass-void">
                    <span className="ticket-pass-void-stamp">{stampLabel}</span>
                  </div>
                </div>
              )}

              {ticket.ticket_code ? (
                <div className="mt-4 text-center">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
                    Ticket code
                  </p>
                  <p className="mt-1 font-mono text-[14px] font-bold tracking-[0.2em] text-ink">
                    {ticket.ticket_code}
                  </p>
                </div>
              ) : null}

              {confirmed && checkedIn ? (
                <p className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700">
                  <IconCheck size={13} />
                  {onlineOnly ? "Joined" : "Checked in"} {formatDateTime(ticket.checked_in_at)}
                </p>
              ) : null}

              {confirmed && !checkedIn ? (
                <p className="mt-3 text-center text-[12px] text-muted">
                  {onlineOnly ? "Online event — use the Join button above when the session opens." : "Show this QR at the entrance."}
                </p>
              ) : null}
            </div>
          </div>
        </TicketShell>

        {ticket.claim_url ? (
          <div className="mt-5 rounded-2xl border border-primary/20 bg-white px-4 py-4 text-center shadow-[var(--shadow-sm)]">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
              Keep this ticket
            </p>
            <p className="mt-1 text-[13px] text-muted">
              Set a password to save it under My Tickets.
            </p>
            <Button href={toAppPath(ticket.claim_url)} className="mt-3 w-full" size="sm">
              Set password
            </Button>
          </div>
        ) : null}
      </main>
    </PublicChrome>
  );
}

function TicketShell({ header, children }: { header: ReactNode; children: ReactNode }) {
  const passRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const [tearY, setTearY] = useState<number | null>(null);

  useEffect(() => {
    const headerEl = headerRef.current;
    const passEl = passRef.current;
    if (!headerEl || !passEl) return;

    const sync = () => {
      const y = headerEl.offsetHeight;
      setTearY(y);
      passEl.style.setProperty("--tear-y", `${y}px`);
    };

    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(headerEl);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="ticket-stage">
      <article
        ref={passRef}
        className="ticket-pass"
        style={tearY != null ? ({ "--tear-y": `${tearY}px` } as CSSProperties) : undefined}
      >
        <div ref={headerRef} className="ticket-pass-top">
          {header}
        </div>
        <div className="ticket-pass-divider" aria-hidden />
        <div className="ticket-pass-bottom">{children}</div>
      </article>
    </div>
  );
}

function MetaRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "ok" | "bad";
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[9px] font-bold uppercase tracking-[0.14em] text-white/55">{label}</dt>
      <dd
        className={cn(
          "mt-1 truncate text-[12.5px] font-semibold capitalize leading-snug text-white",
          tone === "ok" && "text-emerald-200",
          tone === "bad" && "text-rose-200",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
