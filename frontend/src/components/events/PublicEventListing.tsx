import Link from "next/link";
import type { ReactNode } from "react";
import type { EventItem } from "@/lib/api";
import { EventCoverArt, hasEventCover } from "@/components/events/EventCoverArt";
import { sitePaths } from "@/lib/site";
import { clubSocialEntries, socialEntries, socialHref } from "@/lib/socials";
import { googleMapsOpenUrl } from "@/lib/geo";
import { cn } from "@/lib/cn";
import { Badge, Button } from "@/components/ui";
import {
  IconCertificates,
  IconEvents,
  IconExternal,
  IconPin,
  IconTickets,
  SocialMark,
} from "@/components/icons";

export function PublicEventListing({
  event,
  aside,
  preview = false,
}: {
  event: EventItem;
  aside?: ReactNode;
  preview?: boolean;
}) {
  const tz = event.timezone || undefined;
  const startDate = formatLongDate(event.starts_at, tz);
  const startDateShort = formatShortDate(event.starts_at, tz);
  const startTime = formatClock(event.starts_at, tz);
  const endTime = formatClock(event.ends_at, tz);
  const people = event.people ?? [];
  const tickets = event.ticket_types ?? [];
  const prizes = event.prizes ?? [];
  const sponsors = (event.sponsors ?? []).filter((s) => s.show_on_public !== false);
  const clubHref = event.club ? sitePaths.club(event.club.slug) : null;
  const mapsUrl =
    event.venue_lat != null && event.venue_lng != null
      ? googleMapsOpenUrl(String(event.venue_lat), String(event.venue_lng), event.venue ?? undefined)
      : event.venue
        ? googleMapsOpenUrl(undefined, undefined, event.venue)
        : null;
  const remaining = event.remaining_capacity ?? event.capacity;
  const tzShort = formatTzShort(event.timezone);
  const timeLabel = `${startTime ? `${startTime}${endTime ? ` – ${endTime}` : ""}` : "Time TBA"}${
    tzShort ? ` · ${tzShort}` : ""
  }`;
  const onlineOnly = event.location_type === "online";
  const isHybrid = event.location_type === "hybrid";
  const placeLabel = event.venue_label?.trim() || event.venue?.trim() || null;
  const placeTime = [placeLabel, timeLabel].filter(Boolean).join(" — ");
  const statusLabel = preview
    ? "Opens on launch"
    : event.registration_open
      ? "Registration open"
      : "Registration closed";
  const clubSocials = [
    ...(event.club?.website?.trim()
      ? [{ id: "website", label: "Website", href: socialHref("website", event.club.website.trim()) }]
      : []),
    ...clubSocialEntries(event.club?.socials).map((item) => ({
      id: item.id,
      label: item.label,
      href: item.href,
    })),
  ];

  const clubLogo = event.club ? (
    <div className="public-event-logo flex h-[4.25rem] w-[4.25rem] shrink-0 items-center justify-center overflow-hidden rounded-[1.15rem] border border-white bg-white text-xl font-extrabold text-primary shadow-[var(--shadow-md)] ring-[3px] ring-canvas sm:h-[4.75rem] sm:w-[4.75rem] sm:rounded-[1.25rem] sm:text-2xl sm:ring-4">
      {event.club.logo_url ? (
         
        <img src={event.club.logo_url} alt="" className="h-full w-full object-cover" />
      ) : (
        event.club.name[0]
      )}
    </div>
  ) : null;

  return (
    <div className={cn("bg-canvas", preview && "public-event-preview")}>
      <div className="mx-auto max-w-5xl px-4 pb-6 pt-3 sm:px-5 sm:pb-10 sm:pt-5">
        <header className="public-event-hero">
          <div className="public-event-cover-frame -mx-1 sm:-mx-2.5 md:-mx-3">
            <div className="public-event-cover relative overflow-hidden rounded-[1.05rem] text-white sm:rounded-[1.2rem]">
              {hasEventCover(event) ? (
                <>
                  <div className="absolute inset-0">
                    <EventCoverArt event={event} alt="" />
                  </div>
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/45 via-ink/5 to-transparent" />
                </>
              ) : (
                <>
                  <div className="absolute inset-0 bg-[linear-gradient(145deg,#1e296b_0%,#3d4fb2_50%,#4f62c2_100%)]" />
                  <div
                    className="absolute inset-0 opacity-30"
                    style={{
                      backgroundImage:
                        "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.28) 1px, transparent 0)",
                      backgroundSize: "22px 22px",
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/35 via-transparent to-transparent" />
                </>
              )}
            </div>
          </div>

          <div className="relative z-10 -mt-9 px-3 sm:-mt-11 sm:px-4">
            <div className="flex items-end justify-between gap-3">
              {event.club ? (
                preview || !clubHref ? (
                  clubLogo
                ) : (
                  <Link
                    href={clubHref}
                    className="rounded-[1.15rem] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary/40 sm:rounded-[1.25rem]"
                    aria-label={event.club.name}
                  >
                    {clubLogo}
                  </Link>
                )
              ) : (
                <span className="h-[4.25rem] w-[4.25rem] sm:h-[4.75rem] sm:w-[4.75rem]" aria-hidden />
              )}

              {event.club && clubHref && !preview ? (
                <Button
                  href={clubHref}
                  size="md"
                  className="absolute right-3 top-[calc(100%-0.25rem)] h-10 min-h-10 shrink-0 rounded-full px-5 text-sm font-bold shadow-[var(--shadow-sm)] sm:right-4 sm:h-11 sm:min-h-11 sm:px-6"
                >
                  View club
                </Button>
              ) : event.club && preview ? (
                <span className="absolute right-3 top-[calc(100%-0.25rem)] inline-flex h-10 min-h-10 shrink-0 items-center rounded-full bg-primary px-5 text-sm font-bold text-white shadow-[var(--shadow-sm)] sm:right-4 sm:h-11 sm:px-6">
                  View club
                </span>
              ) : null}
            </div>
          </div>

          <div className="mt-4 pr-[7.5rem] sm:mt-5 sm:pr-36">
            <h1 className="break-words text-[1.4rem] font-extrabold leading-[1.12] tracking-tight text-ink sm:text-[1.75rem] md:text-[2rem]">
              {event.title || "Untitled event"}
            </h1>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-muted sm:mt-3 sm:text-sm">
              {placeTime ? (
                <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
                  <IconEvents size={14} className="shrink-0 text-primary" />
                  <span className="truncate font-medium text-ink/70">{placeTime}</span>
                </span>
              ) : null}
              <StatusChip tone={preview || event.registration_open ? "success" : "danger"}>{statusLabel}</StatusChip>
              {event.registration_mode ? (
                <StatusChip tone="primary">{event.registration_mode.replaceAll("_", " ")}</StatusChip>
              ) : null}
            </div>

            {event.summary ? (
              <p className="mt-2.5 max-w-2xl text-[13px] leading-relaxed text-ink/70 sm:mt-3 sm:text-[15px]">
                {event.summary}
              </p>
            ) : null}

            {clubSocials.length ? (
              <div className="mt-3.5 flex flex-wrap items-center gap-1.5 sm:mt-4">
                {clubSocials.map((item) => (
                  <a
                    key={item.id}
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={item.label}
                    title={item.label}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-white text-ink/65 transition-colors hover:border-primary/25 hover:bg-primary-soft hover:text-primary"
                  >
                    <SocialMark id={item.id} size={15} />
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        </header>

        <div
          className={cn(
            "mt-4 grid gap-2.5 sm:mt-5 sm:gap-3",
            aside
              ? "md:grid-cols-[minmax(0,1fr)_minmax(19.5rem,23rem)] md:items-start lg:grid-cols-[minmax(0,1fr)_minmax(21rem,24rem)]"
              : null,
          )}
        >
          <div
            className={
              aside ? "contents md:flex md:min-w-0 md:flex-col md:gap-3" : "flex min-w-0 flex-col gap-3"
            }
          >
          <div className={cn("grid grid-cols-2 items-stretch gap-2.5 sm:gap-3", Boolean(aside) && "order-1")}>
            <InfoCard
              icon={<IconEvents size={14} />}
              label="When"
              title={
                <>
                  <span className="sm:hidden">{startDateShort || "Date TBA"}</span>
                  <span className="hidden sm:inline">{startDate || "Date TBA"}</span>
                </>
              }
              body={timeLabel}
            />
            <InfoCard
              icon={<IconPin size={14} />}
              label="Where"
              title={onlineOnly ? `Online${event.online_platform ? ` · ${event.online_platform}` : ""}` : event.venue || "Venue TBA"}
              body={
                onlineOnly
                  ? "Join link on your ticket"
                  : isHybrid
                    ? `+ Online${event.online_platform ? ` (${event.online_platform})` : ""}`
                    : event.club?.college_name || "Campus venue"
              }
              action={
                !onlineOnly && mapsUrl && event.venue ? (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex min-h-7 items-center gap-1 text-[11px] font-semibold text-primary"
                  >
                    Open in Maps
                    <IconExternal size={11} />
                  </a>
                ) : null
              }
            />
            <InfoCard
              icon={<IconTickets size={14} />}
              label="Capacity"
              title={event.capacity ? `${event.capacity} seats` : "Unlimited"}
              body={
                event.capacity
                  ? `${event.confirmed_count ?? 0} confirmed${remaining != null ? ` · ${remaining} left` : ""}`
                  : `${event.confirmed_count ?? 0} confirmed`
              }
            />
            <InfoCard
              icon={<IconCertificates size={14} />}
              label="Certificates"
              title={event.certificates_enabled ? "Included" : onlineOnly ? "Not included" : "QR pass only"}
              body={
                event.certificates_enabled
                  ? `Issued ${event.certificate_trigger === "on_checkin" ? (onlineOnly ? "when you join" : "on check-in") : "by organizer"}`
                  : onlineOnly ? "Digital ticket with Join button" : "Digital QR ticket"
              }
            />
          </div>

          <article className={cn("grid min-w-0 gap-2.5 sm:gap-3", Boolean(aside) && "order-3 md:order-none")}>
            {event.description || preview ? (
              <section className="surface-panel overflow-hidden">
                <header className="border-b border-line/80 px-3.5 py-2 sm:px-5 sm:py-2.5">
                  <h2 className="text-[13px] font-bold tracking-tight text-ink sm:text-[15px]">About this event</h2>
                </header>
                <div className="px-3.5 py-2.5 sm:px-5 sm:py-3.5">
                  {event.description ? (
                    <AboutBody text={event.description} />
                  ) : (
                    <p className="text-xs leading-relaxed text-muted sm:text-[13px]">Details will appear here when the club adds a description.</p>
                  )}
                </div>
              </section>
            ) : null}

            {people.length ? (
              <section className="surface-panel overflow-hidden">
                <header className="border-b border-line/80 px-3.5 py-2 sm:px-5 sm:py-2.5">
                  <h2 className="text-[13px] font-bold tracking-tight text-ink sm:text-[15px]">Speakers & guests</h2>
                </header>
                <div className="grid gap-2 p-3">
                  {people.map((person) => {
                    const links = socialEntries(person.socials);
                    return (
                      <div key={person.id} className="flex items-start gap-3 rounded-xl bg-canvas/70 px-3 py-2.5">
                        {person.photo_url ? (
                          <img src={person.photo_url} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-extrabold text-primary">
                            {person.name[0]}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-ink">{person.name}</p>
                          <p className="mt-0.5 text-xs capitalize text-muted">
                            {person.kind.replaceAll("_", " ")}
                            {person.designation ? ` · ${person.designation}` : ""}
                            {person.organization ? ` · ${person.organization}` : ""}
                          </p>
                          {person.session_title ? (
                            <p className="mt-1 text-[13px] font-semibold text-ink">{person.session_title}</p>
                          ) : null}
                          {person.bio ? <p className="mt-1 text-xs leading-relaxed text-muted">{person.bio}</p> : null}
                          {links.length ? (
                            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-primary">
                              {links.map((item) => (
                                <a key={item.id} href={item.href} target="_blank" rel="noreferrer">
                                  {item.label}
                                </a>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {!aside && tickets.length ? (
              <section className="surface-panel overflow-hidden">
                <header className="border-b border-line/80 px-3.5 py-2 sm:px-5 sm:py-2.5">
                  <h2 className="text-[13px] font-bold tracking-tight text-ink sm:text-[15px]">Tickets</h2>
                </header>
                <div className="grid gap-2 p-3">
                  {tickets.map((tt) => (
                    <div key={tt.id} className="flex items-start justify-between gap-3 rounded-xl bg-canvas/70 px-3 py-2.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] font-semibold text-ink">{tt.name}</span>
                          <Badge tone={tt.is_free ? "success" : "primary"}>{tt.is_free ? "Free" : `₹${tt.price ?? 0}`}</Badge>
                          {preview && !tt.is_active ? <Badge tone="muted">Hidden</Badge> : null}
                        </div>
                        {tt.description ? <p className="mt-1 text-xs text-muted">{tt.description}</p> : null}
                      </div>
                      {tt.capacity ? (
                        <span className="shrink-0 pt-0.5 text-xs font-semibold text-muted">{tt.capacity} seats</span>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {prizes.length ? (
              <section className="surface-panel overflow-hidden">
                <header className="border-b border-line/80 px-3.5 py-2 sm:px-5 sm:py-2.5">
                  <h2 className="text-[13px] font-bold tracking-tight text-ink sm:text-[15px]">Prizes</h2>
                </header>
                <div className="grid gap-2 p-3">
                  {prizes.map((prize) => (
                    <div key={prize.id} className="flex items-start gap-3 rounded-xl bg-canvas/70 px-3 py-2.5">
                      {prize.rank ? (
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-xs font-extrabold text-primary">
                          {prize.rank}
                        </span>
                      ) : null}
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-ink">{prize.name}</p>
                        <p className="mt-0.5 text-xs text-muted">
                          {prize.scope === "team" ? "Team" : "Individual"}
                          {prize.prize_label ? ` · ${prize.prize_label}` : ""}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {sponsors.length ? (
              <section className="surface-panel overflow-hidden">
                <header className="border-b border-line/80 px-3.5 py-2 sm:px-5 sm:py-2.5">
                  <h2 className="text-[13px] font-bold tracking-tight text-ink sm:text-[15px]">Sponsors & partners</h2>
                </header>
                <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-3">
                  {sponsors.map((sponsor) => (
                    <div key={sponsor.id} className="flex flex-col items-center gap-2 rounded-xl bg-canvas/70 px-3 py-3 text-center">
                      <div className="flex h-12 w-full items-center justify-center overflow-hidden">
                        {sponsor.logo_url ? (
                           
                          <img src={sponsor.logo_url} alt="" className="max-h-12 max-w-full object-contain" />
                        ) : (
                          <span className="text-sm font-extrabold text-primary">{sponsor.name[0]}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-semibold text-ink">{sponsor.name}</p>
                        <p className="text-[10px] text-muted">{sponsor.tier_label || sponsor.tier}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {event.club ? (
              <section className="surface-panel overflow-hidden">
                <div className="flex items-center gap-2.5 px-3.5 py-2.5 sm:px-5 sm:py-3.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary-soft text-xs font-extrabold text-primary sm:h-10 sm:w-10 sm:rounded-xl sm:text-sm">
                    {event.club.logo_url ? (
                      <img src={event.club.logo_url} alt="" className="h-full w-full object-cover" />
                    ) : (
                      event.club.name[0]
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">Organized by</p>
                    {preview || !clubHref ? (
                      <p className="text-[13px] font-semibold text-ink">{event.club.name}</p>
                    ) : (
                      <Link href={clubHref} className="text-[13px] font-semibold text-ink hover:text-primary">
                        {event.club.name}
                      </Link>
                    )}
                    <p className="text-[11px] text-muted">{event.club.college_name || event.club.tagline || "Campus club"}</p>
                  </div>
                </div>
              </section>
            ) : null}
          </article>
          </div>
          {aside ? (
            <aside className="order-2 min-w-0 md:sticky md:top-[4.75rem] md:order-none">{aside}</aside>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function StatusChip({
  tone,
  children,
}: {
  tone: "success" | "danger" | "primary";
  children: ReactNode;
}) {
  const tones = {
    success: "bg-emerald-500/12 text-emerald-700",
    danger: "bg-red-50 text-red-700",
    primary: "bg-primary-soft text-primary",
  };
  return (
    <span className={cn("inline-flex h-5 items-center rounded-md px-1.5 text-[10px] font-semibold capitalize tracking-[0.01em] sm:h-6 sm:px-2 sm:text-[11px]", tones[tone])}>
      {children}
    </span>
  );
}

function InfoCard({
  icon,
  label,
  title,
  body,
  action,
}: {
  icon: ReactNode;
  label: string;
  title: ReactNode;
  body: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="surface-panel flex h-full min-w-0 flex-col px-3 py-2.5 sm:px-4 sm:py-3.5">
      <div className="flex items-center gap-1.5">
        <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary sm:h-7 sm:w-7">
          {icon}
        </div>
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">{label}</h2>
      </div>
      <p className="mt-1.5 break-words text-xs font-semibold leading-snug text-ink sm:text-[13px]">{title}</p>
      <p className="mt-0.5 text-[11px] leading-snug text-muted">{body}</p>
      {action}
    </div>
  );
}

function AboutBody({ text }: { text: string }) {
  if (/<[a-z][\s\S]*>/i.test(text)) {
    return <div className="prose-safe max-w-none text-xs leading-relaxed text-ink sm:text-[13px]" dangerouslySetInnerHTML={{ __html: text }} />;
  }
  return <p className="whitespace-pre-wrap text-xs leading-relaxed text-ink sm:text-[13px]">{text}</p>;
}

function formatLongDate(iso?: string | null, timeZone?: string) {
  return formatDatePart(iso, { weekday: "long", year: "numeric", month: "long", day: "numeric" }, timeZone);
}

function formatShortDate(iso?: string | null, timeZone?: string) {
  return formatDatePart(iso, { weekday: "short", month: "short", day: "numeric" }, timeZone);
}

function formatClock(iso?: string | null, timeZone?: string) {
  return formatDatePart(iso, { hour: "numeric", minute: "2-digit" }, timeZone);
}

function formatDatePart(iso: string | null | undefined, options: Intl.DateTimeFormatOptions, timeZone?: string) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat("en-IN", {
      ...options,
      ...(timeZone ? { timeZone } : {}),
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-IN", options).format(date);
  }
}

function formatTzShort(tz?: string | null) {
  if (!tz) return null;
  try {
    const name = new Intl.DateTimeFormat("en-IN", { timeZone: tz, timeZoneName: "short" })
      .formatToParts(new Date())
      .find((part) => part.type === "timeZoneName")?.value;
    if (name && name !== tz) return name;
  } catch {
    /* keep fallback */
  }
  return tz.includes("/") ? tz.slice(tz.indexOf("/") + 1).replaceAll("_", " ") : tz;
}
