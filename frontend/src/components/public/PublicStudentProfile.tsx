"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import type { StudentPublic } from "@/lib/api";
import { ConnectBar } from "@/components/public/ConnectBar";
import { ProfileCertificateCard } from "@/components/profile/ProfileCertificateCard";
import { Avatar, Badge, Button, EmptyState, Tabs } from "@/components/ui";
import {
  IconCertificates,
  IconClubs,
  IconEvents,
  IconPin,
} from "@/components/icons";
import { copyText, formatDate } from "@/lib/format";
import { resolveMediaUrl } from "@/lib/media";
import { socialEntries, socialHandle } from "@/lib/socials";
import { siteLinks, sitePaths, toAppPath } from "@/lib/site";
import { useAuthStore } from "@/store/auth";
import { cn } from "@/lib/cn";

type StudentClub = NonNullable<StudentPublic["clubs"]>[number];
type StudentBadge = NonNullable<StudentPublic["badges"]>[number];

export function PublicStudentProfile({ student }: { student: StudentPublic }) {
  const { token, user, _hasHydrated } = useAuthStore();
  const clubs = student.clubs ?? [];
  const badges = student.badges ?? [];
  const certificates = student.certificates ?? [];
  const socials = socialEntries(student.socials);
  const avatar = resolveMediaUrl(student.avatar_url);
  const campus = student.college_name?.trim() || null;
  const verifiedCerts = certificates.filter((item) => item.verified).length;
  const attended = badges.filter((badge) => badge.checked_in).length;
  const isOwn = Boolean(_hasHydrated && token && user?.slug && user.slug === student.slug);
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState(clubs.length ? "clubs" : badges.length ? "events" : "certificates");

  const sections = useMemo(
    () => [
      { id: "clubs", label: "Clubs", count: clubs.length },
      { id: "events", label: "Events", count: badges.length },
      { id: "certificates", label: "Certificates", shortLabel: "Certs", count: certificates.length },
    ],
    [badges.length, certificates.length, clubs.length],
  );

  useEffect(() => {
    const previous = document.title;
    document.title = `${student.name} · SkillCrunch Campus`;
    return () => {
      document.title = previous;
    };
  }, [student.name]);

  useEffect(() => {
    function applyHash() {
      const id = window.location.hash.replace("#", "");
      if (id === "clubs" || id === "events" || id === "certificates") setTab(id);
    }
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  function profileUrl() {
    if (typeof window !== "undefined") return window.location.href;
    return student.slug ? siteLinks.student(student.slug) : "";
  }

  async function copyProfileLink() {
    if (await copyText(profileUrl())) setCopied(true);
  }

  function selectTab(id: string) {
    setTab(id);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${id}`);
    }
  }

  async function shareProfile() {
    const url = profileUrl();
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: student.name, text: campus || student.name, url });
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
      return;
    }
    await copyProfileLink();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-6 pt-3 sm:px-5 sm:pb-10 sm:pt-5">
      <section className="public-student-cover relative overflow-hidden rounded-2xl text-white">
        <div className="absolute inset-0 bg-[linear-gradient(145deg,#1e296b_0%,#3d4fb2_48%,#6b7ae8_100%)]" />
        {avatar ? (
          <img src={avatar} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-30 blur-2xl" />
        ) : null}
        <div
          className="absolute inset-0 opacity-35"
          style={{
            backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.28) 1px, transparent 0)",
            backgroundSize: "22px 22px",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/45 via-transparent to-transparent" />
        <div className="relative flex h-full items-end px-3.5 py-3 sm:px-4 sm:py-3.5">
          <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/25 bg-black/40 px-2.5 py-1 backdrop-blur-sm">
            {avatar ? (
              <img src={avatar} alt="" className="h-5 w-5 rounded-full object-cover" />
            ) : (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-xs font-extrabold text-primary">
                {(student.name[0] ?? "?").toUpperCase()}
              </span>
            )}
            <span className="truncate text-xs font-extrabold uppercase tracking-wide text-white/95">
              {campus || "Campus profile"}
            </span>
          </span>
        </div>
      </section>

      <header className="mt-3.5 sm:mt-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="flex min-w-0 items-start gap-3.5">
            <Avatar src={student.avatar_url} name={student.name} size="card" />
            <div className="min-w-0 pt-0.5">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">{campus || "Campus profile"}</p>
              <h1 className="mt-0.5 break-words text-[17px] font-bold leading-tight tracking-tight text-ink sm:text-xl md:text-2xl md:font-extrabold">
                {student.name}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {isOwn ? (
              <Button href={`${sitePaths.me}?tab=profile`} size="sm">
                Edit profile
              </Button>
            ) : null}
            <Button variant="secondary" size="sm" onClick={shareProfile}>
              Share
            </Button>
          </div>
        </div>
      </header>

      {student.bio?.trim() ? (
        <section className="mt-3.5 overflow-hidden surface-panel sm:mt-4">
          <header className="border-b border-line/80 px-3.5 py-2 sm:px-5 sm:py-2.5">
            <h2 className="text-[13px] font-bold tracking-tight text-ink sm:text-[15px]">About</h2>
          </header>
          <div className="px-3.5 py-2.5 sm:px-5 sm:py-3.5">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{student.bio.trim()}</p>
          </div>
        </section>
      ) : null}

      <div className="mt-3.5 grid grid-cols-2 items-stretch gap-2.5 sm:mt-4 sm:gap-3 lg:grid-cols-4">
        <DetailCard
          icon={<IconPin size={14} />}
          label="Campus"
          title={campus || "Campus student"}
          body={campus ? "Home college" : "Visible on campus"}
        />
        <DetailCard
          icon={<IconClubs size={14} />}
          label="Clubs"
          title={`${clubs.length} ${clubs.length === 1 ? "club" : "clubs"}`}
          body={clubs[0]?.club_name || "No public clubs yet"}
          onClick={() => selectTab("clubs")}
        />
        <DetailCard
          icon={<IconEvents size={14} />}
          label="Events"
          title={badges.length ? `${badges.length} ${badges.length === 1 ? "event" : "events"}` : "None yet"}
          body={attended ? `${attended} attended` : "Confirmed on campus"}
          onClick={() => selectTab("events")}
        />
        <DetailCard
          icon={<IconCertificates size={14} />}
          label="Certificates"
          title={
            certificates.length
              ? `${certificates.length} ${certificates.length === 1 ? "certificate" : "certificates"}`
              : "None yet"
          }
          body={
            verifiedCerts
              ? `${verifiedCerts} verified by campus`
              : certificates.length
                ? "Added on this profile"
                : "Issued after events"
          }
          onClick={() => selectTab("certificates")}
        />
      </div>

      <ConnectBar
        items={socials.map((item) => ({
          id: item.id,
          href: item.href,
          label: item.label,
          value: socialHandle(item.value),
          external: true,
        }))}
        emptyText="Send this page to clubs or collaborators."
        copied={copied}
        onCopy={copyProfileLink}
      />

      <section className="mt-3.5 overflow-hidden surface-panel sm:mt-4">
        <Tabs variant="underline" equal items={sections} value={tab} onChange={selectTab} />
        <div className="p-3 sm:p-4" role="tabpanel" id={tab} aria-label={tab}>
          {tab === "clubs" ? (
            clubs.length === 0 ? (
              <EmptyState
                className="border-0 bg-transparent px-3 py-8"
                icon={<IconClubs size={18} />}
                title="No public clubs"
                body="Clubs this person belongs to will show here when they’re listed."
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {clubs.map((club, index) => (
                  <ClubCard key={`${club.club_slug ?? club.club_name}-${index}`} club={club} />
                ))}
              </div>
            )
          ) : null}

          {tab === "events" ? (
            badges.length === 0 ? (
              <EmptyState
                className="border-0 bg-transparent px-3 py-8"
                icon={<IconEvents size={18} />}
                title="No verified events yet"
                body="Tickets and certificates from campus events will appear here."
              />
            ) : (
              <div className="grid gap-3">
                {badges.map((badge, index) => (
                  <EventBadgeCard key={`${badge.event_slug ?? badge.event_name}-${index}`} badge={badge} />
                ))}
              </div>
            )
          ) : null}

          {tab === "certificates" ? (
            certificates.length === 0 ? (
              <EmptyState
                className="border-0 bg-transparent px-3 py-8"
                icon={<IconCertificates size={18} />}
                title="No certificates yet"
                body={
                  isOwn
                    ? "Campus-issued certificates show up here automatically. You can also add one from your account."
                    : "Verified campus certificates and public credentials will appear here."
                }
                action={isOwn ? "Add certificate" : undefined}
                href={isOwn ? `${sitePaths.me}?tab=certificates` : undefined}
              />
            ) : (
              <div className="grid gap-3">
                {certificates.map((certificate) => (
                  <ProfileCertificateCard key={certificate.id} certificate={certificate} />
                ))}
              </div>
            )
          ) : null}
        </div>
      </section>
    </div>
  );
}

function ClubCard({ club }: { club: StudentClub }) {
  const href = club.club_slug ? sitePaths.club(club.club_slug) : null;
  const role = club.title?.trim() || "Member";
  const joined = club.joined_at ? formatDate(club.joined_at) : "";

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
      <div className="absolute left-4 top-16 z-10 flex h-14 w-14 -translate-y-1/2 items-center justify-center overflow-hidden rounded-2xl border border-white bg-white text-lg font-extrabold text-primary shadow-[var(--shadow-sm)]">
        {club.club_logo_url ? (
          <img src={resolveMediaUrl(club.club_logo_url) ?? club.club_logo_url} alt="" className="h-full w-full object-cover" />
        ) : (
          (club.club_name?.[0] ?? "?").toUpperCase()
        )}
      </div>
      <div className="flex flex-1 flex-col px-4 pb-4 pt-12">
        <h3 className="truncate text-[15px] font-bold tracking-tight text-ink group-hover:text-primary">{club.club_name}</h3>
        <Badge tone="primary" className="mt-1.5 self-start">
          {role}
        </Badge>
        {joined ? <p className="mt-2 text-[12px] text-muted">Joined {joined}</p> : null}
        {href ? <span className="mt-3 text-[13px] font-bold text-primary">View club</span> : null}
      </div>
    </>
  );

  const className = cn(
    "group relative flex flex-col overflow-hidden rounded-2xl border border-line/80 bg-white text-left",
    href && "card-hover",
  );

  if (href) {
    return (
      <Link href={href} className={className} aria-label={`${club.club_name}, ${role}`}>
        {inner}
      </Link>
    );
  }

  return <article className={className}>{inner}</article>;
}

function EventBadgeCard({ badge }: { badge: StudentBadge }) {
  const cover = resolveMediaUrl(badge.event_cover_url);
  const eventHref = badge.event_slug ? sitePaths.event(badge.event_slug) : null;
  const clubHref = badge.club_slug ? sitePaths.club(badge.club_slug) : null;
  const verifyHref = badge.certificate ? toAppPath(badge.certificate.verify_url) : null;
  const day = eventDay(badge.date);

  return (
    <article className="overflow-hidden rounded-2xl border border-line/80 bg-canvas/40">
      <div className="flex">
        <div className="relative h-24 w-24 shrink-0 bg-[linear-gradient(145deg,#1e296b_0%,#3d4fb2_100%)] sm:h-auto sm:w-32">
          {cover ? <img src={cover} alt="" className="h-full w-full object-cover" /> : null}
          {day ? (
            <div className="absolute bottom-2 left-2 overflow-hidden rounded-lg bg-white text-center shadow-[var(--shadow-sm)]">
              <p className="bg-primary px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white">{day.month}</p>
              <p className="px-2 py-0.5 text-sm font-extrabold leading-none text-ink">{day.day}</p>
            </div>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 px-3.5 py-3">
          {eventHref ? (
            <Link href={eventHref} className="truncate text-sm font-semibold text-ink hover:text-primary">
              {badge.event_name}
            </Link>
          ) : (
            <p className="truncate text-sm font-semibold text-ink">{badge.event_name}</p>
          )}
          <p className="truncate text-[13px] text-muted">
            {clubHref ? (
              <Link href={clubHref} className="hover:text-ink">
                {badge.club_name}
              </Link>
            ) : (
              badge.club_name
            )}
            {badge.date ? ` · ${formatDate(badge.date)}` : ""}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {badge.checked_in ? <Badge tone="success">Attended</Badge> : <Badge tone="muted">Registered</Badge>}
            {verifyHref ? (
              <Link href={verifyHref} className="text-[12px] font-bold text-primary">
                Verified certificate
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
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

function eventDay(iso?: string | null) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return {
    month: date.toLocaleDateString(undefined, { month: "short" }),
    day: date.toLocaleDateString(undefined, { day: "numeric" }),
  };
}
