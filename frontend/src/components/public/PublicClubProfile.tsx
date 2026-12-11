"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import type { Club, ClubMember, EventItem } from "@/lib/api";
import { EventCoverArt, hasEventCover } from "@/components/events/EventCoverArt";
import { ClubGallery } from "@/components/public/ClubGallery";
import { ConnectBar } from "@/components/public/ConnectBar";
import { Avatar, Badge, Button, EmptyState, Tabs } from "@/components/ui";
import {
  IconEmails,
  IconEvents,
  IconMembers,
  IconPin,
  IconTickets,
} from "@/components/icons";
import { copyText, formatDate, formatWhen } from "@/lib/format";
import { resolveMediaUrl } from "@/lib/media";
import { clubSocialEntries, socialHandle, socialHref } from "@/lib/socials";
import { siteLinks, sitePaths } from "@/lib/site";
import { cn } from "@/lib/cn";

const ROLE_LABELS: Record<string, string> = {
  club_owner: "Owner",
  club_admin: "Admin",
  club_member: "Member",
};

export function PublicClubProfile({ club }: { club: Club }) {
  const members = useMemo(
    () => [...(club.members ?? [])].sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0)),
    [club.members],
  );
  const events = club.upcoming_events ?? [];
  const gallery = club.gallery ?? [];
  const socials = clubSocialEntries(club.socials);
  const website = club.website?.trim() || null;
  const email = club.contact_email?.trim() || null;
  const nextEvent = events[0] ?? null;
  const cover = resolveMediaUrl(club.cover_url);
  const logo = resolveMediaUrl(club.logo_url);
  const joinedOn = club.created_at ? formatDate(club.created_at) : "";
  const campus = club.college_name?.trim() || null;
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState("events");
  const showEventRail = Boolean(nextEvent) && tab === "events";

  const sections = useMemo(
    () => [
      { id: "events", label: "Events", count: events.length },
      { id: "team", label: "Team", count: members.length },
      { id: "photos", label: "Photos", count: gallery.length },
    ],
    [events.length, gallery.length, members.length],
  );

  const connectItems = useMemo(
    () => [
      ...(email ? [{ id: "email", href: `mailto:${email}`, label: "Email", value: email }] : []),
      ...(website
        ? [
            {
              id: "website",
              href: socialHref("website", website),
              label: "Website",
              value: website.replace(/^https?:\/\//, ""),
              external: true,
            },
          ]
        : []),
      ...socials.map((item) => ({
        id: item.id,
        href: item.href,
        label: item.label,
        value: socialHandle(item.value),
        external: true,
      })),
    ],
    [email, website, socials],
  );

  useEffect(() => {
    const previous = document.title;
    document.title = `${club.name} · SkillCrunch Campus`;
    return () => {
      document.title = previous;
    };
  }, [club.name]);

  useEffect(() => {
    function applyHash() {
      const id = window.location.hash.replace("#", "");
      if (id === "events" || id === "team" || id === "photos") setTab(id);
    }
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  useEffect(() => {
    if (copied) {
      const timer = window.setTimeout(() => setCopied(false), 1800);
      return () => window.clearTimeout(timer);
    }
  }, [copied]);

  function clubUrl() {
    return typeof window !== "undefined" ? window.location.href : siteLinks.club(club.slug);
  }

  async function copyClubLink() {
    if (await copyText(clubUrl())) setCopied(true);
  }

  function selectTab(id: string) {
    setTab(id);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${id}`);
    }
  }

  async function shareClub() {
    const url = clubUrl();
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: club.name, text: club.tagline || club.name, url });
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
      return;
    }
    await copyClubLink();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-6 pt-3 sm:px-5 sm:pb-10 sm:pt-5">
      <section className="public-club-cover relative overflow-hidden rounded-2xl text-white">
        {cover ? (
          <>
            <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/20 to-transparent" />
          </>
        ) : (
          <>
            <div className="absolute inset-0 bg-[linear-gradient(145deg,#1e296b_0%,#3d4fb2_48%,#6b7ae8_100%)]" />
            {logo ? (
              <img src={logo} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-30 blur-2xl" />
            ) : null}
            <div
              className="absolute inset-0 opacity-35"
              style={{
                backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.28) 1px, transparent 0)",
                backgroundSize: "22px 22px",
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/45 via-transparent to-transparent" />
          </>
        )}
        <div className="relative flex h-full items-end px-3.5 py-3 sm:px-4 sm:py-3.5">
          <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/25 bg-black/40 px-2.5 py-1 backdrop-blur-sm">
            {logo ? (
              <img src={logo} alt="" className="h-5 w-5 rounded-full object-cover" />
            ) : (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-xs font-extrabold text-primary">
                {club.name[0]}
              </span>
            )}
            <span className="truncate text-xs font-extrabold uppercase tracking-wide text-white/95">
              {campus || "Campus club"}
            </span>
          </span>
        </div>
      </section>

      <header className="mt-3.5 sm:mt-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-white text-lg font-extrabold text-primary shadow-[var(--shadow-sm)] sm:h-16 sm:w-16 sm:text-xl">
              {logo ? <img src={logo} alt={`${club.name} logo`} className="h-full w-full object-cover" /> : club.name[0]}
            </div>
            <div className="min-w-0 pt-0.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">{campus || "Campus club"}</p>
              <h1 className="mt-0.5 break-words text-[17px] font-bold leading-tight tracking-tight text-ink sm:text-xl md:text-2xl md:font-extrabold">
                {club.name}
              </h1>
              {club.tagline ? (
                <p className="mt-1 max-w-2xl text-sm font-medium leading-relaxed text-ink/75 sm:text-[15px]">{club.tagline}</p>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {nextEvent ? (
              <Button href={`/e/${nextEvent.slug}`} size="sm">
                {eventIsLive(nextEvent) ? "Join live event" : "Register"}
              </Button>
            ) : email ? (
              <a href={`mailto:${email}`} className="btn-primary btn-primary-sm">
                Contact club
              </a>
            ) : null}
            <Button variant="secondary" size="sm" onClick={shareClub}>
              Share
            </Button>
          </div>
        </div>
      </header>

      {club.description?.trim() ? (
        <section id="about" className="club-public-section mt-3.5 surface-panel overflow-hidden sm:mt-4">
          <header className="border-b border-line/80 px-3.5 py-2 sm:px-5 sm:py-2.5">
            <h2 className="text-[13px] font-bold tracking-tight text-ink sm:text-[15px]">About</h2>
          </header>
          <div className="px-3.5 py-2.5 sm:px-5 sm:py-3.5">
            <AboutBody text={club.description} />
          </div>
        </section>
      ) : null}

      <div className="mt-3.5 grid grid-cols-2 items-stretch gap-2.5 sm:mt-4 sm:gap-3 lg:grid-cols-4">
        {campus ? (
          <DetailCard icon={<IconPin size={14} />} label="Campus" title={campus} body="Home college" />
        ) : email ? (
          <DetailCard icon={<IconEmails size={14} />} label="Contact" title={email} body="Email the club" />
        ) : null}
        {joinedOn ? (
          <DetailCard icon={<IconEvents size={14} />} label="Joined on" title={joinedOn} body="On SkillCrunch Campus" />
        ) : null}
        <DetailCard
          icon={<IconMembers size={14} />}
          label="Team"
          title={`${members.length} ${members.length === 1 ? "member" : "members"}`}
          body={members.length ? "Listed on this page" : "No public members yet"}
          onClick={() => selectTab("team")}
        />
        <DetailCard
          icon={<IconTickets size={14} />}
          label="Upcoming"
          title={events.length ? `${events.length} ${events.length === 1 ? "event" : "events"}` : "None scheduled"}
          body={nextEvent ? nextEvent.title : "Open an event to get a ticket"}
          onClick={() => selectTab("events")}
        />
      </div>

      <ConnectBar
        items={connectItems}
        emptyText="Send this page to students or collaborators."
        copied={copied}
        onCopy={copyClubLink}
      />

      <section className="club-public-section mt-3.5 overflow-hidden surface-panel sm:mt-4">
        <Tabs variant="underline" equal items={sections} value={tab} onChange={selectTab} />
        <div
          className={cn(
            "grid gap-0",
            showEventRail &&
              "md:grid-cols-[minmax(0,1fr)_minmax(19.5rem,23rem)] md:items-start lg:grid-cols-[minmax(0,1fr)_minmax(21rem,24rem)]",
          )}
        >
          <div className="min-w-0 p-3 sm:p-4" role="tabpanel" id={tab} aria-label={tab}>
            {tab === "events" ? (
              events.length === 0 ? (
                <EmptyState
                  className="border-0 bg-transparent px-3 py-8"
                  icon={<IconEvents size={18} />}
                  title="No events announced"
                  body="When this club publishes a session, it will show up here."
                />
              ) : (
                <div className="grid gap-3">
                  <FeaturedEventCard event={nextEvent!} />
                  {events.slice(1).map((event) => (
                    <EventRow key={event.id} event={event} />
                  ))}
                </div>
              )
            ) : null}

            {tab === "team" ? (
              members.length === 0 ? (
                <EmptyState
                  className="border-0 bg-transparent px-3 py-8"
                  icon={<IconMembers size={18} />}
                  title="No team listed"
                  body="People the club lists on this page will show up here."
                />
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(16.5rem,20rem))]">
                  {members.map((member) => (
                    <MemberCard key={member.id} member={member} />
                  ))}
                </div>
              )
            ) : null}

            {tab === "photos" ? <ClubGallery photos={gallery} embedded /> : null}
          </div>

          {showEventRail ? (
            <aside className="min-w-0 border-t border-line/80 md:border-l md:border-t-0">
              <SidebarEventCard event={nextEvent!} framed={false} />
            </aside>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function FeaturedEventCard({ event }: { event: EventItem }) {
  const live = eventIsLive(event);
  const day = eventDay(event.starts_at);

  return (
    <Link
      href={`/e/${event.slug}`}
      className="card-hover group overflow-hidden rounded-2xl border border-line/80 bg-canvas/40"
    >
      <div className="relative h-40 overflow-hidden bg-[linear-gradient(145deg,#1e296b_0%,#3d4fb2_100%)] sm:h-48">
        {hasEventCover(event) ? (
          <>
            <EventCoverArt event={event} />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/20 to-transparent" />
          </>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-t from-ink/45 via-transparent to-transparent" />
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {live ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-white/95 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-primary">
              <span className="h-1.5 w-1.5 animate-live-breathe rounded-full bg-primary" />
              Live
            </span>
          ) : (
            <span
              className={
                event.registration_open
                  ? "inline-flex h-6 items-center rounded-md border border-emerald-400/40 bg-emerald-500/20 px-2 text-[11px] font-semibold text-emerald-50"
                  : "inline-flex h-6 items-center rounded-md border border-white/25 bg-black/35 px-2 text-[11px] font-semibold text-white"
              }
            >
              {event.registration_open ? "Registration open" : "Closed"}
            </span>
          )}
          {event.certificates_enabled ? (
            <span className="inline-flex h-6 items-center rounded-md border border-amber-400/40 bg-amber-400/20 px-2 text-[11px] font-semibold text-amber-50">
              Certificates
            </span>
          ) : null}
        </div>
        {day ? (
          <div className="absolute bottom-3 left-3 overflow-hidden rounded-xl bg-white text-center shadow-[var(--shadow-md)]">
            <p className="bg-primary px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">{day.month}</p>
            <p className="px-3 py-1 text-lg font-extrabold leading-none text-ink">{day.day}</p>
          </div>
        ) : null}
      </div>
      <div className="px-4 py-3.5">
        <h3 className="text-base font-bold tracking-tight text-ink group-hover:text-primary">{event.title}</h3>
        <p className="mt-1 truncate text-sm text-muted">
          {formatWhen(event.starts_at) || "Date TBA"}
          <span className="text-line"> · </span>
          {event.venue_label || event.venue || "Venue TBA"}
        </p>
        {event.summary ? <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-muted">{event.summary}</p> : null}
        <span className="mt-3 inline-flex text-[13px] font-bold text-primary">
          {live ? "Join now" : event.registration_open ? "Get ticket" : "View event"}
        </span>
      </div>
    </Link>
  );
}

function EventRow({ event }: { event: EventItem }) {
  const live = eventIsLive(event);

  return (
    <Link
      href={`/e/${event.slug}`}
      className="flex overflow-hidden rounded-xl border border-line/80 bg-canvas/50 transition hover:border-primary/30"
    >
      <div className="h-24 w-24 shrink-0 bg-[linear-gradient(145deg,#1e296b_0%,#3d4fb2_100%)] sm:h-auto sm:w-32">
        {hasEventCover(event) ? (
          <EventCoverArt event={event} />
        ) : (
          <span className="flex h-full items-end p-2.5 text-[11px] font-bold uppercase tracking-wide text-white/80">
            {event.title.slice(0, 10)}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-between gap-3 px-3.5 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{event.title}</p>
          <p className="mt-0.5 truncate text-[13px] text-muted">
            {formatWhen(event.starts_at) || "Date TBA"}
            <span className="text-line"> · </span>
            {event.venue_label || event.venue || "Venue TBA"}
          </p>
        </div>
        <Badge tone={live ? "primary" : event.registration_open ? "success" : "muted"}>
          {live ? "Live" : event.registration_open ? "Open" : "Closed"}
        </Badge>
      </div>
    </Link>
  );
}

function SidebarEventCard({ event, framed = true }: { event: EventItem; framed?: boolean }) {
  const live = eventIsLive(event);
  const day = eventDay(event.starts_at);

  return (
    <section className={cn("overflow-hidden", framed && "surface-panel")}>
      <header className="px-3.5 py-2 sm:px-5 sm:py-2.5">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
          {live ? "Happening now" : "Up next"}
        </h2>
      </header>
      <div className="p-4">
        <div className="flex gap-3">
          {day ? (
            <div className="overflow-hidden rounded-xl border border-line bg-white text-center">
              <p className="bg-primary px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">{day.month}</p>
              <p className="px-2.5 py-1 text-lg font-extrabold leading-none text-ink">{day.day}</p>
            </div>
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-soft text-primary">
              <IconEvents size={18} />
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-bold leading-snug text-ink">{event.title}</p>
            <p className="mt-0.5 text-[13px] text-muted">
              {formatWhen(event.starts_at) || "Date TBA"}
              {event.venue_label || event.venue ? ` · ${event.venue_label || event.venue}` : ""}
            </p>
          </div>
        </div>
        <Button href={`/e/${event.slug}`} className="mt-4 w-full" size="sm">
          {live ? "Join live event" : event.registration_open ? "Get ticket" : "View event"}
        </Button>
      </div>
    </section>
  );
}

function MemberCard({ member }: { member: ClubMember }) {
  const role = member.title?.trim() || ROLE_LABELS[member.roles?.[0] ?? ""] || "Member";
  const joined = member.joined_at ? formatDate(member.joined_at) : "";
  const href = member.slug ? sitePaths.student(member.slug) : null;

  const inner = (
    <>
      <div
        className="h-16 bg-[linear-gradient(145deg,#eef1fb_0%,#dfe5f8_52%,#cfd7f4_100%)]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(61,79,178,0.18) 1px, transparent 0), linear-gradient(145deg,#eef1fb 0%,#dfe5f8 52%,#cfd7f4 100%)",
          backgroundSize: "14px 14px, auto",
        }}
      />
      <div className="absolute left-4 top-16 z-10 -translate-y-1/2 rounded-full bg-white p-[3px] shadow-[var(--shadow-sm)]">
        <Avatar src={member.avatar_url} name={member.name} size="card" />
      </div>
      <div className="flex flex-1 flex-col px-4 pb-4 pt-12">
        <h3 className="truncate text-[15px] font-bold tracking-tight text-ink group-hover:text-primary">
          {member.name}
        </h3>
        <Badge tone="primary" className="mt-1.5 self-start">
          {role}
        </Badge>
        {joined ? <p className="mt-2 text-[12px] text-muted">Joined {joined}</p> : null}
        {member.bio?.trim() ? (
          <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-muted">{member.bio.trim()}</p>
        ) : null}
        {href ? <span className="mt-3 text-[13px] font-bold text-primary">View profile</span> : null}
      </div>
    </>
  );

  const className = cn(
    "group relative flex flex-col overflow-hidden rounded-2xl border border-line/80 bg-white text-left",
    href && "card-hover",
  );

  if (href) {
    return (
      <Link href={href} className={className} aria-label={`${member.name}, ${role}`}>
        {inner}
      </Link>
    );
  }

  return <article className={className}>{inner}</article>;
}

function DetailCard({
  icon,
  label,
  title,
  body,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  title: ReactNode;
  body: ReactNode;
  onClick?: () => void;
}) {
  const content = (
    <>
      <div className="flex items-center gap-1.5">
        <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary sm:h-7 sm:w-7">
          {icon}
        </div>
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">{label}</h2>
      </div>
      <p className="mt-1.5 break-words text-xs font-semibold leading-snug text-ink sm:text-[13px]">{title}</p>
      <p className="mt-0.5 text-[11px] leading-snug text-muted">{body}</p>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="surface-panel flex h-full min-w-0 flex-col px-3 py-2.5 text-left sm:px-4 sm:py-3.5"
      >
        {content}
      </button>
    );
  }

  return <div className="surface-panel flex h-full min-w-0 flex-col px-3 py-2.5 sm:px-4 sm:py-3.5">{content}</div>;
}

function AboutBody({ text }: { text: string }) {
  if (/<[a-z][\s\S]*>/i.test(text)) {
    return <div className="prose-safe max-w-none text-sm leading-relaxed text-ink" dangerouslySetInnerHTML={{ __html: text }} />;
  }
  return <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{text}</p>;
}

function eventIsLive(event: EventItem) {
  if (event.is_live) return true;
  const now = Date.now();
  const start = event.starts_at ? new Date(event.starts_at).getTime() : null;
  const end = event.ends_at ? new Date(event.ends_at).getTime() : null;
  return Boolean(start && start <= now && (end ? end >= now : true));
}

function eventDay(iso?: string | null) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return {
    month: date.toLocaleDateString(undefined, { month: "short" }),
    day: date.toLocaleDateString(undefined, { day: "numeric" }),
  };
}
