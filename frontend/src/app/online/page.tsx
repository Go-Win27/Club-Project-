"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { firstError, publicApi, type OnlineHub, type OnlineHubEvent } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { openOnlineSession } from "@/lib/online-join";
import { countdown, formatTime, liveJoinState } from "@/lib/online";
import { useNow } from "@/lib/use-now";
import { sitePaths } from "@/lib/site";
import { cn } from "@/lib/cn";
import { PublicChrome } from "@/components/public/PublicChrome";
import { EventCoverArt } from "@/components/events/EventCoverArt";
import { Avatar, Badge, Button, EmptyState, Skeleton, Toast } from "@/components/ui";
import { IconExternal, IconEvents } from "@/components/icons";

export default function OnlineEventsPage() {
  const { token, _hasHydrated } = useAuthStore();
  const [hub, setHub] = useState<OnlineHub | null>(null);
  const [error, setError] = useState<string | null>(null);
  const now = useNow(15_000);

  useEffect(() => {
    if (!_hasHydrated) return;
    let cancelled = false;
    publicApi
      .onlineEvents(token)
      .then((res) => {
        if (!cancelled) setHub(res.data);
      })
      .catch((err) => {
        if (!cancelled) setError(firstError(err) || "Could not load online events.");
      });
    return () => {
      cancelled = true;
    };
  }, [_hasHydrated, token]);

  // Sessions move between sections as time passes (upcoming → live → ended).
  const liveIds = new Set(hub?.live.map((e) => e.id));
  const mine = hub?.mine.filter((e) => !liveIds.has(e.id)) ?? [];
  const nothing = hub && !hub.live.length && !hub.upcoming.length && !hub.recordings.length && !hub.mine.length;

  return (
    <PublicChrome>
      <main className="animate-rise mx-auto max-w-5xl px-4 py-8 sm:px-5 sm:py-12">
        <header className="mb-8 max-w-2xl">
          <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-primary">Online events</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Join from anywhere</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-muted">
            Live sessions, webinars and workshops from campus clubs. Register once — your <strong className="text-ink">Join</strong>{" "}
            button unlocks here and on your ticket {hub?.join_lead_minutes ?? 15} minutes before the start.
          </p>
          {!token && _hasHydrated ? (
            <p className="mt-3 text-[13px] text-muted">
              <Link href={sitePaths.login} className="font-semibold text-primary hover:underline">
                Sign in
              </Link>{" "}
              to see your registered sessions here.
            </p>
          ) : null}
        </header>

        <Toast message={error} tone="danger" />

        {!hub && !error ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-72" />
            ))}
          </div>
        ) : null}

        {nothing ? (
          <EmptyState
            icon={<IconEvents size={18} />}
            title="No online events right now"
            body="When clubs schedule webinars, workshops or live streams, they'll show up here."
            action="Explore clubs"
            href={sitePaths.home}
          />
        ) : null}

        {hub ? (
          <div className="grid gap-10">
            <Section
              title="Live now"
              live
              events={hub.live}
              now={now}
              empty={hub.upcoming.length ? "Nothing live at the moment — see what's coming up below." : null}
            />
            {mine.length ? <Section title="Your sessions" events={mine} now={now} /> : null}
            <Section title="Upcoming" events={hub.upcoming} now={now} />
            <Section title="Recordings" events={hub.recordings} now={now} />
          </div>
        ) : null}
      </main>
    </PublicChrome>
  );
}

function Section({
  title,
  events,
  now,
  live = false,
  empty = null,
}: {
  title: string;
  events: OnlineHubEvent[];
  now: number;
  live?: boolean;
  empty?: string | null;
}) {
  if (!events.length && !empty) return null;
  return (
    <section>
      <div className="mb-4 flex items-center gap-2.5">
        {live && events.length ? <span className="h-2.5 w-2.5 animate-live-breathe rounded-full bg-danger" /> : null}
        <h2 className="text-lg font-extrabold tracking-tight text-ink">{title}</h2>
        {events.length ? <span className="text-sm font-semibold text-muted">{events.length}</span> : null}
      </div>
      {events.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <HubCard key={event.id} event={event} now={now} />
          ))}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-line bg-white/70 px-5 py-6 text-sm text-muted">{empty}</p>
      )}
    </section>
  );
}

function HubCard({ event, now }: { event: OnlineHubEvent; now: number }) {
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const state = liveJoinState(event.join_state, event.join_opens_at, null, now);
  const ticket = event.my_ticket_code;
  const opensIn = countdown(event.join_opens_at, now);

  async function join() {
    if (!ticket) return;
    setError(null);
    setJoining(true);
    try {
      await openOnlineSession(ticket);
    } catch (err) {
      setError(firstError(err) || "Could not open the session.");
    } finally {
      setJoining(false);
    }
  }

  let action: ReactNode;
  if (state === "ended") {
    action = event.recording_url ? (
      <Button href={event.recording_url} variant="secondary" className="w-full">
        <IconExternal size={14} />
        Watch recording
      </Button>
    ) : (
      <Button href={sitePaths.event(event.slug)} variant="secondary" className="w-full">
        Event details
      </Button>
    );
  } else if (ticket && state === "open") {
    action = (
      <Button className="w-full" onClick={join} loading={joining}>
        <IconExternal size={14} />
        Join now
      </Button>
    );
  } else if (ticket) {
    action = (
      <div className="grid gap-2">
        <Button className="w-full" disabled>
          {state === "no_link" ? "Link coming soon" : `Join opens ${opensIn ? `in ${opensIn}` : "soon"}`}
        </Button>
        <Link href={sitePaths.ticket(ticket)} className="text-center text-[13px] font-semibold text-primary hover:underline">
          View my ticket
        </Link>
      </div>
    );
  } else if (event.registration_open) {
    action = (
      <Button href={sitePaths.event(event.slug)} className="w-full">
        {state === "open" ? "Register & join" : "Register"}
      </Button>
    );
  } else {
    action = (
      <Button href={sitePaths.event(event.slug)} variant="secondary" className="w-full">
        Event details
      </Button>
    );
  }

  return (
    <article className="surface-panel flex flex-col overflow-hidden">
      <Link href={sitePaths.event(event.slug)} className="relative block aspect-[16/9] bg-canvas">
        {event.cover_url || event.cover_preset ? (
          <EventCoverArt event={event} />
        ) : (
          <div className="flex h-full w-full flex-col justify-end bg-gradient-to-br from-primary via-indigo-600 to-sky-500 p-4 text-white">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/75">{event.platform ?? "Online"}</p>
            <p className="mt-1 line-clamp-2 text-lg font-extrabold leading-tight">{event.title}</p>
          </div>
        )}
        {state === "open" ? (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-danger px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            Live
          </span>
        ) : null}
        {ticket ? (
          <span className="absolute right-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
            Registered
          </span>
        ) : null}
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-4">
        {event.club ? (
          <Link href={sitePaths.club(event.club.slug)} className="flex items-center gap-2 text-[12px] font-bold text-muted hover:text-ink">
            <Avatar src={event.club.logo_url} name={event.club.name} size="sm" className="h-6 w-6 rounded-md text-[10px]" />
            <span className="truncate">{event.club.name}</span>
          </Link>
        ) : null}
        <div>
          <Link href={sitePaths.event(event.slug)} className="line-clamp-2 text-[16px] font-extrabold leading-snug text-ink hover:text-primary">
            {event.title}
          </Link>
          <p className="mt-1 text-[13px] text-muted">{formatTime(event.starts_at)}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {event.platform ? <Badge tone="primary" className="normal-case">{event.platform}</Badge> : null}
          {event.location_type === "hybrid" ? <Badge tone="muted" className="normal-case">Hybrid</Badge> : null}
          {!event.is_public ? <Badge tone="muted" className="normal-case">Invite only</Badge> : null}
        </div>
        <div className={cn("mt-auto pt-1")}>{action}</div>
        {error ? <p className="text-[12px] font-semibold text-danger">{error}</p> : null}
      </div>
    </article>
  );
}
