"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { eventApi, firstError, type EventAnalytics, type EventItem } from "@/lib/api";
import { useEventWorkspace } from "@/components/events/EventWorkspace";
import { EventCoverArt, hasEventCover } from "@/components/events/EventCoverArt";
import { EventCoverPicker } from "@/components/events/EventCoverPicker";
import { EventPublicLinkActions } from "@/components/events/EventPublicLinkActions";
import {
  AnalyticsLegend,
  CheckInGauge,
  FunnelStages,
  ParticipationChart,
  TicketMixList,
} from "@/components/events/EventAnalyticsViews";
import { useAuthStore } from "@/store/auth";
import { eventPath } from "@/lib/event-nav";
import { formatWhen } from "@/lib/format";
import { toAppUrl } from "@/lib/site";
import { COVER_IDEAL } from "@/lib/event-covers";
import { Badge, Button, EmptyState, ListRow, Panel, Skeleton, StatCard, Toast, statusTone } from "@/components/ui";
import {
  IconChart,
  IconEmails,
  IconEvents,
  IconLink,
  IconQr,
  IconSettings,
  IconTickets,
} from "@/components/icons";
import { cn } from "@/lib/cn";

const CHECKLIST_HREF: Record<string, string> = {
  basics: "/setup?step=details",
  tickets: "/setup?step=details",
  capacity: "/setup?step=details",
  cover: "/setup?step=banner",
  staff: "/setup?step=team",
  certs: "/setup?step=rewards",
};

function displayUrl(url: string) {
  return url.replace(/^https?:\/\//, "");
}

export default function EventOverviewPage() {
  const { event, setEvent } = useEventWorkspace();
  const { token, club } = useAuthStore();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [coverOpen, setCoverOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [analytics, setAnalytics] = useState<EventAnalytics | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const eventId = event?.id;

  useEffect(() => {
    if (!token || !club || eventId == null) return;
    let cancelled = false;
    eventApi
      .analytics(token, club.id, eventId)
      .then((res) => {
        if (!cancelled) setAnalytics(res.data);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setAnalyticsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, eventId]);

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

  if (!event) return null;

  const checklist = event.checklist;
  const items = checklist?.items ?? [];
  const doneCount = items.filter((item) => item.done).length;
  const openRequired = items.filter((item) => item.required && !item.done).length;

  const confirmed = analytics?.stats.confirmed ?? event.confirmed_count ?? 0;
  const pending = analytics?.stats.pending ?? event.pending_count ?? 0;
  const checkedIn = analytics?.stats.checked_in ?? event.checked_in_count ?? 0;
  const registered = analytics?.stats.registered ?? confirmed + pending;
  const rate = analytics?.stats.checkin_rate ?? (confirmed > 0 ? Math.round((checkedIn / confirmed) * 100) : 0);
  const remaining =
    analytics?.stats.remaining_capacity ??
    (event.capacity == null ? null : (event.remaining_capacity ?? 0));
  const capacity = analytics?.stats.capacity ?? event.capacity ?? null;

  const draft = event.status === "draft";
  const cancelled = event.status === "cancelled";
  const series = analytics?.series ?? [];
  const recentSeries = series.slice(-14);
  const hasChartData = recentSeries.some((point) => point.registrations > 0 || point.checkins > 0);

  const funnelStages = [
    { label: "Registered", value: registered, color: "bg-primary" },
    { label: "Confirmed", value: confirmed, color: "bg-primary/65" },
    { label: "Checked in", value: checkedIn, color: "bg-success" },
    { label: "Certified", value: analytics?.stats.certified ?? 0, color: "bg-success/70" },
  ];

  async function publish() {
    if (!token || !club || !event) return;
    setPublishing(true);
    setError(null);
    try {
      const res = await eventApi.publish(token, club.id, event.id);
      setEvent(res.data);
      setMessage("Published. Share the public link.");
    } catch (err) {
      setError(firstError(err));
    } finally {
      setPublishing(false);
    }
  }

  return (
    <main className="animate-rise page-main page-stack">
      <Toast message={error} tone="danger" />
      <Toast message={message} />

      {cancelled ? (
        <div className="rounded-xl border border-danger/20 bg-red-50 px-4 py-3.5">
          <p className="text-[13px] font-bold text-danger">Event cancelled</p>
          <p className="mt-1 text-[13px] text-danger/80">
            Public registration is closed. Existing sign-ups are marked cancelled and check-in is disabled.
          </p>
        </div>
      ) : null}

      <CoverHero event={event} onEdit={() => setCoverOpen(true)} />

      <EventCoverPicker
        open={coverOpen}
        onClose={() => setCoverOpen(false)}
        event={event}
        onSaved={(next) => {
          setEvent(next);
          setMessage("Cover updated.");
        }}
      />

      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Confirmed"
          value={analyticsLoading && !analytics ? "—" : confirmed}
          caption={`${registered} total registered`}
          href={eventPath(event.id, "/registrations")}
        />
        <StatCard
          label="Pending"
          value={analyticsLoading && !analytics ? "—" : pending}
          caption={pending ? "Needs a decision" : "Inbox is clear"}
          href={eventPath(event.id, "/registrations")}
          emphasize={pending > 0}
        />
        <StatCard
          label="Check-in rate"
          value={analyticsLoading && !analytics ? "—" : `${rate}%`}
          caption={checkedIn ? `${checkedIn} through the door` : "No check-ins yet"}
          href={eventPath(event.id, "/check-in")}
        />
        <StatCard
          label="Capacity left"
          value={
            analyticsLoading && !analytics
              ? "—"
              : capacity == null
                ? "Open"
                : (remaining ?? 0)
          }
          caption={capacity != null ? `of ${capacity} seats` : "No cap set"}
          href={eventPath(event.id, "/settings?tab=rules")}
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <Panel
          title="Participation"
          subtitle="Registrations and check-ins over time"
          action={
            <div className="flex items-center gap-3">
              <AnalyticsLegend />
              <Button href={eventPath(event.id, "/analytics")} variant="ghost" size="sm">
                <IconChart size={14} />
                Full analytics
              </Button>
            </div>
          }
        >
          {analyticsLoading && !analytics ? (
            <Skeleton className="h-52" />
          ) : hasChartData ? (
            <ParticipationChart points={recentSeries} />
          ) : (
            <EmptyState
              className="py-10"
              icon={<IconChart size={18} />}
              title="No participation data yet"
              body={
                draft
                  ? "Publish and share the event link to start collecting registrations."
                  : "Share the public link — daily registrations and check-ins will appear here."
              }
              action={event.public_url ? undefined : draft ? "Continue setup" : undefined}
              href={draft ? eventPath(event.id, "/setup") : undefined}
            />
          )}
        </Panel>

        <Panel title="Conversion" subtitle="Registration to attendance">
          {analyticsLoading && !analytics ? (
            <Skeleton className="h-40" />
          ) : (
            <>
              <div className="flex items-center gap-4">
                <CheckInGauge value={rate} />
                <div className="min-w-0 space-y-1.5">
                  <p className="text-sm font-semibold text-muted">Attendance rate</p>
                  <p className="text-sm leading-relaxed text-muted">
                    <span className="font-bold text-ink">{checkedIn}</span> of{" "}
                    <span className="font-bold text-ink">{confirmed}</span> confirmed guests checked in.
                  </p>
                  {(analytics?.stats.certified ?? 0) > 0 ? (
                    <p className="text-[13px] text-muted">
                      <span className="font-bold text-ink">{analytics?.stats.certified}</span> certificates issued
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="mt-5 border-t border-line pt-4">
                <FunnelStages stages={funnelStages} />
              </div>
            </>
          )}
        </Panel>
      </section>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        {draft || openRequired > 0 ? (
          <Panel
            title={draft ? "Publish checklist" : "Setup checklist"}
            subtitle={
              draft
                ? checklist?.ready
                  ? "Required items are done. Publish when you're ready."
                  : `${openRequired} required ${openRequired === 1 ? "item" : "items"} left`
                : `${doneCount} of ${items.length} complete`
            }
            count={openRequired || undefined}
            countTone="warning"
            action={
              draft ? (
                <Button disabled={!checklist?.ready || publishing} onClick={publish}>
                  {publishing ? "Publishing…" : "Publish"}
                </Button>
              ) : (
                <Badge tone={statusTone(event.status)}>{event.status}</Badge>
              )
            }
            bodyClassName="p-0"
          >
            {items.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-muted">No checklist items.</p>
            ) : (
              items.map((item) => (
                <Link
                  key={item.id}
                  href={
                    draft
                      ? eventPath(event.id, CHECKLIST_HREF[item.id] ?? "/setup")
                      : eventPath(event.id, "/settings")
                  }
                  className="flex items-center gap-3.5 border-b border-line px-5 py-3.5 last:border-0 transition hover:bg-canvas/70"
                >
                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                      item.done ? "bg-emerald-500/12 text-emerald-700" : "bg-amber-500/12 text-amber-700",
                    )}
                  >
                    {item.done ? <CheckMark /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink">{item.label}</p>
                    <p className="mt-0.5 text-[13px] text-muted">{item.required ? "Required" : "Recommended"}</p>
                  </div>
                  <span className={cn("text-[13px] font-bold", item.done ? "text-success" : "text-primary")}>
                    {item.done ? "Done" : "Fix"}
                  </span>
                </Link>
              ))
            )}
          </Panel>
        ) : (
          <Panel
            title="Ticket mix"
            subtitle="Confirmed seats by ticket type"
            action={
              <Button href={eventPath(event.id, "/analytics")} variant="ghost" size="sm">
                Details
              </Button>
            }
          >
            {analyticsLoading && !analytics ? (
              <Skeleton className="h-36" />
            ) : (
              <TicketMixList tickets={analytics?.tickets ?? []} />
            )}
          </Panel>
        )}

        <div className="space-y-4">
          <Panel
            title="Public link"
            subtitle={`${formatWhen(event.starts_at) || "Dates TBA"} · ${event.registration_mode.replaceAll("_", " ")}`}
          >
            {event.public_url ? (
              <div className="space-y-3">
                <div className="flex min-h-11 items-center gap-2.5 rounded-2xl border border-line bg-canvas/80 px-3.5 ring-1 ring-black/[0.02]">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                    <IconLink size={15} />
                  </span>
                  <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
                    {displayUrl(toAppUrl(event.public_url))}
                  </p>
                </div>
                <EventPublicLinkActions
                  url={event.public_url}
                  onCopied={() => setMessage("Link copied.")}
                />
              </div>
            ) : (
              <p className="text-sm text-muted">Publish the event to generate a public registration link.</p>
            )}
          </Panel>

          <Panel title="Next actions" bodyClassName="p-0">
            <div className="divide-y divide-line">
              <ListRow
                href={eventPath(event.id, "/registrations")}
                leading={
                  <ActionIcon tone={pending > 0 ? "warning" : "muted"}>
                    <IconTickets size={17} />
                  </ActionIcon>
                }
                title="Review registrations"
                subtitle={pending ? `${pending} waiting for a decision` : "Approve or waitlist people"}
                trailing={<IconChevronRight />}
              />
              <ListRow
                href={eventPath(event.id, "/check-in")}
                leading={
                  <ActionIcon>
                    <IconQr size={17} />
                  </ActionIcon>
                }
                title="Open check-in"
                subtitle="Scan tickets at the door"
                trailing={<IconChevronRight />}
              />
              <ListRow
                href={eventPath(event.id, "/analytics")}
                leading={
                  <ActionIcon>
                    <IconChart size={17} />
                  </ActionIcon>
                }
                title="View analytics"
                subtitle={`${analytics?.stats.emails_sent ?? 0} emails · ${analytics?.stats.winners ?? 0} winners`}
                trailing={<IconChevronRight />}
              />
              <ListRow
                href={eventPath(event.id, "/emails")}
                leading={
                  <ActionIcon>
                    <IconEmails size={17} />
                  </ActionIcon>
                }
                title="Send a reminder"
                subtitle="Email confirmed attendees"
                trailing={<IconChevronRight />}
              />
              <ListRow
                href={draft ? eventPath(event.id, "/setup") : eventPath(event.id, "/settings")}
                leading={
                  <ActionIcon>
                    <IconSettings size={17} />
                  </ActionIcon>
                }
                title={draft ? "Continue setup" : "Edit setup"}
                subtitle="Tickets, cover, and capacity"
                trailing={<IconChevronRight />}
              />
            </div>
          </Panel>
        </div>
      </section>
    </main>
  );
}

function CoverHero({
  event,
  onEdit,
}: {
  event: EventItem;
  onEdit: () => void;
}) {
  const when = formatWhen(event.starts_at) || "Dates TBA";
  const venue = event.venue || "Venue TBA";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-canvas">
      {hasEventCover(event) ? (
        <>
          <div className="h-36 w-full sm:h-40">
            <EventCoverArt event={event} />
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/75 via-ink/15 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3.5 sm:p-4">
            <div className="min-w-0">
              {event.is_live ? (
                <span className="mb-1.5 inline-flex items-center gap-1.5 rounded-md bg-white/95 px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-primary">
                  <span className="h-1.5 w-1.5 animate-live-breathe rounded-full bg-primary" />
                  Live
                </span>
              ) : null}
              <p className="truncate text-sm font-bold text-white sm:text-base">{venue}</p>
              <p className="mt-0.5 truncate text-xs text-white/80 sm:text-sm">{when}</p>
            </div>
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex h-7 shrink-0 items-center justify-center rounded-full bg-white px-3.5 text-[11px] font-semibold tracking-[-0.01em] text-primary shadow-[0_1px_2px_rgba(26,29,46,0.08)] transition hover:bg-[#f4f6fc] active:bg-[#eef0fb]"
            >
              Change cover
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          onClick={onEdit}
          className="flex h-36 w-full flex-col items-center justify-center gap-2 px-4 text-center transition hover:bg-primary-soft/40 sm:h-40"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-primary shadow-[var(--shadow-sm)]">
            <IconEvents size={20} />
          </span>
          <p className="text-base font-extrabold text-ink">Add a cover image</p>
          <p className="max-w-sm text-sm text-muted">
            Pick a suggested look, reuse a saved cover, or upload · ideal {COVER_IDEAL.label} ({COVER_IDEAL.ratio})
          </p>
        </button>
      )}
    </div>
  );
}

function ActionIcon({
  children,
  tone = "muted",
}: {
  children: ReactNode;
  tone?: "muted" | "warning";
}) {
  return (
    <span
      className={cn(
        "flex h-10 w-10 items-center justify-center rounded-xl",
        tone === "warning" ? "bg-amber-500/12 text-amber-700" : "bg-canvas text-muted",
      )}
    >
      {children}
    </span>
  );
}

function CheckMark() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
      <path d="M5 12.5 10 17.5 19 7.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconChevronRight() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-muted" aria-hidden>
      <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
