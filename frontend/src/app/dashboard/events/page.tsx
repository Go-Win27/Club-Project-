"use client";

import Link from "next/link";
import { useMemo, useState, useEffect, type ReactNode } from "react";
import { eventApi, firstError, type EventItem } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { sitePaths, toAppUrl } from "@/lib/site";
import {
  Badge,
  Button,
  EmptyState,
  PageHeader,
  SearchInput,
  Skeleton,
  StatCard,
  Tabs,
  Toast,
  statusTone,
} from "@/components/ui";
import { IconChevron, IconEvents, IconLink } from "@/components/icons";
import { EventCoverArt, hasEventCover } from "@/components/events/EventCoverArt";
import { copyText, formatWhen } from "@/lib/format";
import { eventSetupPath } from "@/lib/event-nav";
import { cn } from "@/lib/cn";

type EventBucket = "live" | "upcoming" | "drafts" | "past";
type FilterId = "all" | EventBucket;

const SECTION_ORDER: {
  id: EventBucket;
  label: string;
  hint: string;
  swatch: string;
}[] = [
  { id: "live", label: "Live now", hint: "Check-in is open", swatch: "bg-primary" },
  { id: "upcoming", label: "Upcoming", hint: "Published and still to come", swatch: "bg-[#4194ff]" },
  { id: "drafts", label: "Drafts", hint: "Finish setup, then publish", swatch: "bg-warning" },
  { id: "past", label: "Past", hint: "Completed or cancelled", swatch: "bg-muted/50" },
];

function bucket(event: EventItem): EventBucket {
  const now = Date.now();
  const start = event.starts_at ? new Date(event.starts_at).getTime() : null;
  const end = event.ends_at ? new Date(event.ends_at).getTime() : null;
  if (event.status === "draft") return "drafts";
  if (event.status === "cancelled" || event.status === "completed") return "past";
  if (event.is_live || (start && end && start <= now && now <= end)) return "live";
  if (end && end < now) return "past";
  return "upcoming";
}

function sortKey(event: EventItem) {
  return event.starts_at ? new Date(event.starts_at).getTime() : Number.POSITIVE_INFINITY;
}

function EventCard({
  event,
  section,
  onCopy,
  onPublish,
}: {
  event: EventItem;
  section: EventBucket;
  onCopy: (url: string) => void;
  onPublish: (event: EventItem) => void;
}) {
  const confirmed = event.confirmed_count ?? 0;
  const pending = event.pending_count ?? 0;
  const checkedIn = event.checked_in_count ?? 0;
  const workspaceHref = `${sitePaths.events}/${event.id}`;
  const href = event.status === "draft" ? eventSetupPath(event.id) : workspaceHref;

  return (
    <article
      className={cn(
        "surface-panel card-hover group relative overflow-hidden",
        section === "live" && "ring-1 ring-primary/15",
      )}
    >
      <Link href={href} className="absolute inset-0 z-0" aria-label={`Open ${event.title}`} />
      <span
        className={cn(
          "pointer-events-none absolute inset-y-0 left-0 z-10 w-[3px]",
          section === "live" && "bg-primary",
          section === "upcoming" && "bg-[#4194ff]",
          section === "drafts" && "bg-warning",
          section === "past" && "bg-muted/40",
        )}
      />
      <div className="relative z-10 flex gap-4 p-4 pl-5 pointer-events-none">
        <div
          className={cn(
            "relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl sm:h-24 sm:w-24",
            event.cover_url || event.cover_preset ? "bg-canvas" : "bg-gradient-to-br from-primary/20 via-primary/5 to-accent/15",
          )}
        >
          {hasEventCover(event) ? (
            <EventCoverArt event={event} />
          ) : (
            <span className="flex h-full w-full items-end p-2.5 text-[11px] font-bold uppercase tracking-wide text-primary/70">
              {event.title.slice(0, 8)}
            </span>
          )}
          {section === "live" ? (
            <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-white/95 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary shadow-sm">
              <span className="h-1.5 w-1.5 animate-live-breathe rounded-full bg-primary" />
              Live
            </span>
          ) : null}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-base font-bold tracking-tight text-ink group-hover:text-primary">{event.title}</h3>
              <p className="mt-1 truncate text-sm text-muted">
                {formatWhen(event.starts_at) || "Dates TBA"}
                <span className="text-line"> · </span>
                {event.venue_label || event.venue || "Venue TBA"}
              </p>
            </div>
            <Badge tone={section === "live" ? "primary" : statusTone(event.status)}>
              {section === "live" ? "live" : event.status}
            </Badge>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="inline-flex h-7 items-center rounded-lg bg-canvas px-2.5 text-xs font-semibold tabular-nums text-ink">
              {confirmed}
              {event.capacity ? ` / ${event.capacity}` : ""} confirmed
            </span>
            {pending > 0 ? (
              <span className="inline-flex h-7 items-center rounded-lg bg-warning/15 px-2.5 text-xs font-semibold tabular-nums text-warning">
                {pending} pending
              </span>
            ) : null}
            {section === "live" || checkedIn > 0 ? (
              <span className="inline-flex h-7 items-center rounded-lg bg-emerald-500/12 px-2.5 text-xs font-semibold tabular-nums text-emerald-700">
                {checkedIn} checked in
              </span>
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5 pointer-events-auto">
            <Button href={href} size="sm" variant="secondary">
              {event.status === "draft" ? "Continue setup" : "Open"}
            </Button>
            {event.public_url ? (
              <Button size="sm" variant="ghost" onClick={() => onCopy(event.public_url ?? "")}>
                <IconLink size={13} />
                Copy link
              </Button>
            ) : null}
            {event.status === "draft" ? (
              <Button size="sm" variant="ghost" onClick={() => onPublish(event)}>
                Publish
              </Button>
            ) : null}
            {section === "live" ? (
              <Button href={`${href}/check-in`} size="sm">
                Check-in
              </Button>
            ) : null}
            {pending > 0 ? (
              <Button href={`${href}/registrations`} size="sm" variant="ghost" className="text-warning hover:text-warning">
                Review
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}

function EventGroup({
  label,
  hint,
  swatch,
  count,
  defaultOpen,
  children,
}: {
  label: string;
  hint: string;
  swatch: string;
  count: number;
  defaultOpen: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section>
      <button type="button" className="cu-group" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <IconChevron size={14} className={cn("text-muted transition", open ? "" : "-rotate-90")} />
        <span className={cn("cu-group-swatch", swatch)} />
        <span className="text-sm font-bold">{label}</span>
        <span className="rounded-md bg-white px-2 py-0.5 text-xs font-bold tabular-nums text-muted shadow-sm">
          {count}
        </span>
        <span className="hidden text-xs text-muted sm:inline">{hint}</span>
      </button>
      {open ? <div className="mt-2 grid gap-3">{children}</div> : null}
    </section>
  );
}

function EventsSkeleton() {
  return (
    <div className="page-stack">
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-[5.75rem] rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-12 rounded-xl" />
      {[0, 1].map((index) => (
        <Skeleton key={index} className="h-32 rounded-xl" />
      ))}
    </div>
  );
}

export default function EventsPage() {
  const { token, club, hasPermission } = useAuthStore();
  const canCreate = hasPermission("events.create");
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterId>("all");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !club) return;
    eventApi
      .list(token, club.id)
      .then((res) => setEvents(res.data))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id]);

  const counts = useMemo(() => {
    const next = { all: events.length, live: 0, upcoming: 0, drafts: 0, past: 0 };
    for (const event of events) next[bucket(event)] += 1;
    return next;
  }, [events]);

  const matched = useMemo(() => {
    const q = query.trim().toLowerCase();
    const scoped = filter === "all" ? events : events.filter((event) => bucket(event) === filter);
    if (!q) return scoped;
    return scoped.filter(
      (event) =>
        event.title.toLowerCase().includes(q) ||
        (event.venue ?? "").toLowerCase().includes(q) ||
        event.status.toLowerCase().includes(q),
    );
  }, [events, query, filter]);

  const sections = useMemo(() => {
    const grouped: Record<EventBucket, EventItem[]> = {
      live: [],
      upcoming: [],
      drafts: [],
      past: [],
    };
    for (const event of matched) {
      grouped[bucket(event)].push(event);
    }
    for (const key of Object.keys(grouped) as EventBucket[]) {
      grouped[key].sort((a, b) => {
        const diff = sortKey(a) - sortKey(b);
        return key === "past" ? -diff : diff;
      });
    }
    return SECTION_ORDER.map((meta) => ({ ...meta, items: grouped[meta.id] })).filter((section) => section.items.length > 0);
  }, [matched]);

  const pending = events.reduce((sum, e) => sum + (e.pending_count ?? 0), 0);
  const firstPending = events.find((e) => (e.pending_count ?? 0) > 0);
  const liveEvents = events.filter((e) => bucket(e) === "live");
  const liveChecked = liveEvents.reduce((s, e) => s + (e.checked_in_count ?? 0), 0);
  const liveConfirmed = liveEvents.reduce((s, e) => s + (e.confirmed_count ?? 0), 0);
  const liveRate = liveConfirmed > 0 ? Math.round((liveChecked / liveConfirmed) * 100) : 0;

  function toggleFilter(next: FilterId) {
    setFilter((current) => (current === next ? "all" : next));
  }

  async function handleCopy(url: string) {
    await copyText(toAppUrl(url));
    setMessage("Link copied.");
  }

  async function handlePublish(event: EventItem) {
    if (!token || !club) return;
    try {
      await eventApi.publish(token, club.id, event.id);
      const res = await eventApi.list(token, club.id);
      setEvents(res.data);
      setMessage("Published.");
    } catch (err) {
      setError(firstError(err));
    }
  }

  return (
    <>
      <PageHeader
        title="Events"
        subtitle="Create, publish, and run the full event workflow."
        actions={
          canCreate ? (
            <Button size="sm" href={`${sitePaths.events}/new`}>
              New event
            </Button>
          ) : null
        }
      />
      <main className="animate-rise page-main page-stack">
        <Toast message={error} tone="danger" />
        <Toast message={message} />

        {loading && events.length === 0 ? (
          <EventsSkeleton />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <StatCard
                label="Upcoming"
                value={counts.upcoming}
                caption="Published events still to come"
                active={filter === "upcoming"}
                onClick={() => toggleFilter("upcoming")}
              />
              <StatCard
                label="Pending approvals"
                value={pending}
                caption={pending ? "Jump to review" : "No approvals waiting"}
                emphasize={pending > 0}
                href={firstPending ? `${sitePaths.events}/${firstPending.id}/registrations` : undefined}
              />
              <StatCard
                label="Live check-in"
                value={liveEvents.length ? `${liveRate}%` : "—"}
                caption={liveEvents.length ? `${liveChecked} of ${liveConfirmed} confirmed` : "No live events right now"}
                active={filter === "live"}
                onClick={liveEvents.length ? () => toggleFilter("live") : undefined}
              />
            </div>

            <div className="cu-toolbar">
              <Tabs
                variant="bare"
                className="min-w-0 flex-1"
                value={filter}
                onChange={(id) => setFilter(id as FilterId)}
                items={[
                  { id: "all", label: "All", count: counts.all },
                  { id: "live", label: "Live", count: counts.live },
                  { id: "upcoming", label: "Upcoming", count: counts.upcoming },
                  { id: "drafts", label: "Drafts", count: counts.drafts },
                  { id: "past", label: "Past", count: counts.past },
                ]}
              />
              <SearchInput
                className="cu-search w-full sm:w-64 sm:shrink-0"
                placeholder="Search events"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            {events.length === 0 ? (
              <EmptyState
                icon={<IconEvents size={18} />}
                title="No events yet"
                body="Create an event, finish setup, then publish the public registration link."
                action={canCreate ? "Create event" : undefined}
                href={canCreate ? `${sitePaths.events}/new` : undefined}
              />
            ) : sections.length === 0 ? (
              <EmptyState
                icon={<IconEvents size={18} />}
                title="No matching events"
                body="Try another search or tap All to reset filters."
              />
            ) : (
              <div className="space-y-5">
                {sections.map((section, index) => (
                  <EventGroup
                    key={section.id}
                    label={section.label}
                    hint={section.hint}
                    swatch={section.swatch}
                    count={section.items.length}
                    defaultOpen={section.id !== "past" || index === 0}
                  >
                    {section.items.map((event) => (
                      <EventCard
                        key={event.id}
                        event={event}
                        section={section.id}
                        onCopy={handleCopy}
                        onPublish={handlePublish}
                      />
                    ))}
                  </EventGroup>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
}
