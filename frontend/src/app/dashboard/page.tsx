"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { clubApi, type DashboardData } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { sitePaths } from "@/lib/site";
import { Avatar, Badge, Button, EmptyState, PageHeader, Panel, Skeleton, statusTone } from "@/components/ui";
import { IconChevron, IconEvents, IconExternal, IconLetters, IconPlus, IconTickets } from "@/components/icons";
import { formatDate, formatRelative } from "@/lib/format";
import { cn } from "@/lib/cn";

type FunnelRow = {
  id: number;
  title: string;
  status: string;
  registrations: number;
  confirmed: number;
  checked_in: number;
};

type SeriesPoint = { date: string; registrations: number; checkins: number };

function plural(count: number, singular: string, pluralForm?: string) {
  return `${count} ${count === 1 ? singular : pluralForm ?? `${singular}s`}`;
}

function shortDay(iso?: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Rounds an axis maximum up to a readable tick value. */
function niceMax(value: number) {
  if (value <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  return Math.ceil(value / magnitude) * magnitude;
}

function sum(points: SeriesPoint[], key: "registrations" | "checkins") {
  return points.reduce((total, point) => total + (point[key] ?? 0), 0);
}

function deltaPercent(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 0 : 100;
  return Math.round(((current - previous) / previous) * 100);
}

export default function DashboardHomePage() {
  const { token, club, hasPermission } = useAuthStore();
  const canCreate = hasPermission("events.create");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<7 | 14>(14);

  useEffect(() => {
    if (!token || !club) return;
    clubApi
      .dashboard(token, club.id)
      .then((res) => setData(res.data))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id]);

  const stats = data?.stats ?? {
    members: 0,
    events: 0,
    registrations: 0,
    upcoming_events: 0,
    pending_approvals: 0,
    checkin_rate: 0,
    emails_sent: 0,
    certificates_issued: 0,
    confirmed: 0,
    checked_in: 0,
    letters_pending: 0,
  };
  const series = useMemo(() => (data?.series ?? []) as SeriesPoint[], [data?.series]);
  const funnel = (data?.funnel ?? []) as FunnelRow[];
  const activity = data?.activity ?? [];

  const confirmed = stats.confirmed ?? 0;
  const checkedIn = stats.checked_in ?? 0;
  const conversion = stats.registrations ? Math.round((confirmed / stats.registrations) * 100) : 0;
  const attendanceRate = stats.checkin_rate ?? 0;
  const openItems = (stats.pending_approvals ?? 0) + (stats.letters_pending ?? 0);

  const trend = useMemo(() => {
    const recent = series.slice(-7);
    const previous = series.slice(-14, -7);
    return {
      registrations: deltaPercent(sum(recent, "registrations"), sum(previous, "registrations")),
      checkins: deltaPercent(sum(recent, "checkins"), sum(previous, "checkins")),
      recentRegistrations: sum(recent, "registrations"),
      recentCheckins: sum(recent, "checkins"),
    };
  }, [series]);

  const chartSeries = range === 7 ? series.slice(-7) : series;
  const hasChartData = chartSeries.some((point) => point.registrations > 0 || point.checkins > 0);

  const attentionItems = [
    stats.pending_approvals
      ? {
          label: `${plural(stats.pending_approvals, "registration")} awaiting approval`,
          hint: "People are waiting to hear back before they can attend.",
          href: sitePaths.events,
          action: "Review",
          tone: "warning" as const,
          icon: <IconTickets size={16} />,
        }
      : null,
    stats.letters_pending
      ? {
          label: `${plural(stats.letters_pending, "permission letter")} need follow-up`,
          hint: "Draft or sent letters still need a decision.",
          href: sitePaths.letters,
          action: "Open",
          tone: "warning" as const,
          icon: <IconLetters size={16} />,
        }
      : null,
    stats.upcoming_events
      ? null
      : canCreate
        ? {
            label: "Nothing is on the calendar",
            hint: "Create an event so members have something to register for.",
            href: `${sitePaths.events}/new`,
            action: "Create event",
            tone: "primary" as const,
            icon: <IconEvents size={16} />,
          }
        : null,
  ].filter(Boolean) as {
    label: string;
    hint: string;
    href: string;
    action: string;
    tone: "warning" | "primary";
    icon: ReactNode;
  }[];
  const warningCount = attentionItems.filter((item) => item.tone === "warning").length;

  return (
    <>
      <PageHeader
        kicker="Analytics"
        title={club?.name ?? "Club dashboard"}
        subtitle={club?.college_name || "Club operations overview"}
        actions={
          <>
            {club?.slug ? (
              <Button href={sitePaths.club(club.slug)} variant="secondary">
                <IconExternal size={15} />
                Public page
              </Button>
            ) : null}
            {canCreate ? (
              <Button href={`${sitePaths.events}/new`}>
                <IconPlus size={15} />
                Create event
              </Button>
            ) : null}
          </>
        }
      />

      <main className="animate-rise page-main page-stack">
        {loading && !data ? (
          <DashboardSkeleton />
        ) : (
          <>
            {/* KPI row */}
            <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              <KpiCard
                label="Registrations"
                value={stats.registrations}
                delta={trend.registrations}
                caption={`${trend.recentRegistrations} in last 7 days`}
                spark={series.map((point) => point.registrations)}
                color="var(--primary)"
                href={sitePaths.events}
              />
              <KpiCard
                label="Check-ins"
                value={checkedIn}
                delta={trend.checkins}
                caption={`${trend.recentCheckins} in last 7 days`}
                spark={series.map((point) => point.checkins)}
                color="var(--success)"
                href={sitePaths.attendance}
              />
              <KpiCard
                label="Active members"
                value={stats.members}
                caption={
                  stats.pending_approvals
                    ? `${plural(stats.pending_approvals, "request")} pending`
                    : "All memberships current"
                }
                href={sitePaths.members}
              />
              <KpiCard
                label="Certificates issued"
                value={stats.certificates_issued ?? 0}
                caption={`${plural(stats.emails_sent ?? 0, "campaign")} sent`}
                href={sitePaths.certificates}
              />
            </section>

            <section className="grid gap-4 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
              <Panel
                title="Participation over time"
                subtitle="Daily registrations and check-ins"
                action={
                  <div className="flex items-center gap-3">
                    <Legend />
                    <div className="flex rounded-xl border border-line bg-canvas p-1">
                      {([7, 14] as const).map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setRange(option)}
                          className={cn(
                            "h-8 rounded-lg px-3 text-[13px] font-semibold transition",
                            range === option ? "bg-white text-primary shadow-sm" : "text-muted hover:text-ink",
                          )}
                        >
                          {option}d
                        </button>
                      ))}
                    </div>
                  </div>
                }
              >
                {hasChartData ? (
                  <TrendChart points={chartSeries} />
                ) : (
                  <EmptyState
                    className="py-12"
                    title="No participation data yet"
                    body="Publish an event and share the registration link to start collecting data."
                  />
                )}
              </Panel>

              <Panel title="Conversion" subtitle="Registration to attendance">
                <div className="flex items-center gap-5">
                  <Gauge value={attendanceRate} />
                  <div className="min-w-0 space-y-1.5">
                    <p className="text-sm font-semibold text-muted">Attendance rate</p>
                    <p className="text-sm leading-relaxed text-muted">
                      <span className="font-bold text-ink">{checkedIn}</span> of{" "}
                      <span className="font-bold text-ink">{confirmed}</span> confirmed attendees checked in.
                    </p>
                  </div>
                </div>

                <div className="mt-5 space-y-3 border-t border-line pt-4">
                  <FunnelStage label="Registered" value={stats.registrations} total={stats.registrations} color="bg-primary" />
                  <FunnelStage label="Confirmed" value={confirmed} total={stats.registrations} color="bg-primary/60" />
                  <FunnelStage label="Checked in" value={checkedIn} total={stats.registrations} color="bg-success" />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-4">
                  <MiniStat label="Confirm rate" value={`${conversion}%`} />
                  <MiniStat label="Open items" value={openItems} emphasize={openItems > 0} />
                </div>
              </Panel>
            </section>

            <section className="grid gap-4 lg:grid-cols-2">
              <Panel
                title="Needs attention"
                subtitle={warningCount ? "These need a decision from your team" : "Priorities for your team"}
                count={warningCount || undefined}
                countTone="warning"
                bodyClassName={attentionItems.length ? "p-0" : "p-5"}
              >
                {attentionItems.length === 0 ? (
                  <div className="flex items-start gap-3.5 rounded-xl bg-emerald-500/8 px-4 py-4">
                    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700">
                      <CheckIcon />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-ink">You&apos;re all caught up</p>
                      <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                        No approvals or letters waiting. {plural(stats.upcoming_events, "upcoming event")} on the calendar.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div>
                    {attentionItems.map((item) => (
                      <Link
                        key={item.label}
                        href={item.href}
                        className="flex items-start gap-3.5 border-b border-line px-5 py-4 last:border-0 transition hover:bg-canvas/70"
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                            item.tone === "warning" && "bg-amber-500/12 text-amber-700",
                            item.tone === "primary" && "bg-primary-soft text-primary",
                          )}
                        >
                          {item.icon}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-ink">{item.label}</p>
                          <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{item.hint}</p>
                        </div>
                        <span className="mt-1 shrink-0 text-sm font-bold text-primary">{item.action}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </Panel>

              <Panel
                title="Recent activity"
                subtitle="Latest registrations"
                action={
                  <Link href={sitePaths.events} className="text-sm font-bold text-primary hover:underline">
                    All events
                  </Link>
                }
                bodyClassName="p-0"
              >
                {activity.length === 0 ? (
                  <p className="px-4 py-10 text-center text-sm text-muted">No registrations yet.</p>
                ) : (
                  activity.slice(0, 6).map((item, index) => {
                    const parts = activityParts(item);
                    const href = item.event_id ? `${sitePaths.events}/${item.event_id}` : sitePaths.events;
                    return (
                      <Link
                        key={`${item.title}-${index}`}
                        href={href}
                        className="flex items-center gap-3.5 border-b border-line px-5 py-3.5 last:border-0 transition hover:bg-canvas/70"
                      >
                        <Avatar name={parts.who} size="md" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">{parts.who}</p>
                          <p className="mt-0.5 truncate text-[13px] text-muted">
                            {parts.what}
                            {item.at ? ` · ${formatRelative(item.at)}` : ""}
                          </p>
                        </div>
                        <Badge tone={statusTone(item.status)}>{item.status}</Badge>
                      </Link>
                    );
                  })
                )}
              </Panel>
            </section>

            <Panel
              title="Event performance"
              subtitle="Registration, confirmation and attendance"
              action={
                <Button href={sitePaths.events} variant="secondary">
                  Manage events
                </Button>
              }
              bodyClassName="bg-canvas/60 p-4 sm:p-5"
            >
              {funnel.length === 0 ? (
                <EmptyState
                  className="bg-white"
                  icon={<IconEvents size={18} />}
                  title="No events yet"
                  body="Create your first event and share the public registration link."
                  action={canCreate ? "Create event" : undefined}
                  href={canCreate ? `${sitePaths.events}/new` : undefined}
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {funnel.map((row) => (
                    <EventPerformanceCard key={row.id} row={row} />
                  ))}
                </div>
              )}
            </Panel>
          </>
        )}
      </main>
    </>
  );
}

function Legend() {
  return (
    <div className="flex gap-3 text-[13px] font-semibold text-muted">
      <span className="inline-flex items-center gap-1.5">
        <i className="h-2 w-2 rounded-full bg-primary" /> Registrations
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i className="h-2 w-2 rounded-full bg-success" /> Check-ins
      </span>
    </div>
  );
}

function TrendChart({ points }: { points: SeriesPoint[] }) {
  const peak = Math.max(...points.flatMap((point) => [point.registrations, point.checkins]), 1);
  const axisMax = niceMax(peak);
  const ticks = [axisMax, Math.round(axisMax / 2), 0];

  return (
    <div className="mt-1 flex gap-3">
      <div className="flex h-52 flex-col justify-between py-0.5 text-[11px] font-semibold tabular-nums text-muted">
        {ticks.map((tick) => (
          <span key={tick}>{tick}</span>
        ))}
      </div>

      <div className="min-w-0 flex-1">
        <div className="relative h-52">
          {[0, 50, 100].map((line) => (
            <span
              key={line}
              className={cn(
                "pointer-events-none absolute inset-x-0 border-t",
                line === 0 ? "border-line" : "border-dashed border-line/70",
              )}
              style={{ bottom: `${line}%` }}
            />
          ))}
          <div className="absolute inset-0 flex items-end gap-1 sm:gap-2">
            {points.map((point) => (
              <div
                key={point.date}
                className="group relative flex h-full min-w-0 flex-1 items-end justify-center gap-[3px]"
              >
                <Bar value={point.registrations} max={axisMax} className="bg-primary group-hover:bg-primary-hover" />
                <Bar value={point.checkins} max={axisMax} className="bg-success/85 group-hover:bg-success" />

                <div className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-xl bg-ink px-3 py-2 text-[13px] font-semibold text-white shadow-lg group-hover:block">
                  <p>{formatDate(point.date)}</p>
                  <p className="text-white/75">
                    {point.registrations} regs · {point.checkins} check-ins
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-2 flex justify-between text-[11px] font-semibold text-muted">
          <span>{shortDay(points[0]?.date)}</span>
          <span className="hidden sm:inline">{shortDay(points[Math.floor(points.length / 2)]?.date)}</span>
          <span>{shortDay(points[points.length - 1]?.date)}</span>
        </div>
      </div>
    </div>
  );
}

function Bar({ value, max, className }: { value: number; max: number; className: string }) {
  const height = value === 0 ? 2 : Math.max(4, (value / max) * 100);
  return (
    <span
      className={cn("w-full max-w-[14px] rounded-t-[3px] transition-[height,background-color] duration-200", className)}
      style={{ height: `${height}%` }}
    />
  );
}

function Gauge({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = 34;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="relative h-28 w-28 shrink-0">
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
        <circle cx="40" cy="40" r={radius} fill="none" stroke="var(--canvas)" strokeWidth="9" />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke="var(--success)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference - (clamped / 100) * circumference}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-extrabold tabular-nums text-ink">{clamped}%</span>
      </div>
    </div>
  );
}

function FunnelStage({
  label,
  value,
  total,
  color,
}: {
  label: string;
  value: number;
  total: number;
  color: string;
}) {
  const width = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold text-muted">{label}</span>
        <span className="font-bold tabular-nums text-ink">{value}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas">
        <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function MiniStat({ label, value, emphasize }: { label: string; value: string | number; emphasize?: boolean }) {
  return (
    <div className="rounded-xl bg-canvas px-3.5 py-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</p>
      <p className={cn("mt-1 text-xl font-extrabold tabular-nums", emphasize ? "text-warning" : "text-ink")}>
        {value}
      </p>
    </div>
  );
}

function Sparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const step = 100 / (values.length - 1);
  const line = values.map((value, index) => `${index * step},${28 - (value / max) * 24}`).join(" ");

  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="h-8 w-full" aria-hidden>
      <polyline points={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function KpiCard({
  label,
  value,
  caption,
  delta,
  spark,
  color,
  href,
}: {
  label: string;
  value: string | number;
  caption: string;
  delta?: number;
  spark?: number[];
  color?: string;
  href: string;
}) {
  const showSpark = spark && spark.some((point) => point > 0);

  return (
    <Link
      href={href}
      className="surface-panel card-hover group flex min-h-[7.5rem] flex-col p-5 sm:min-h-[8.25rem]"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold leading-tight text-muted">{label}</p>
        {typeof delta === "number" ? <DeltaBadge value={delta} /> : null}
      </div>
      <p className="mt-2 text-2xl font-extrabold leading-none tracking-tight tabular-nums text-ink">{value}</p>
      <p className="mt-2 line-clamp-2 text-[13px] font-medium leading-snug text-muted">{caption}</p>
      {showSpark ? (
        <div className="mt-auto pt-2 opacity-80 transition group-hover:opacity-100">
          <Sparkline values={spark} color={color ?? "var(--primary)"} />
        </div>
      ) : null}
    </Link>
  );
}

function DeltaBadge({ value }: { value: number }) {
  const positive = value > 0;
  const flat = value === 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
        flat && "bg-canvas text-muted",
        positive && "bg-emerald-500/12 text-emerald-700",
        !positive && !flat && "bg-red-50 text-danger",
      )}
    >
      {flat ? "—" : positive ? "▲" : "▼"} {Math.abs(value)}%
    </span>
  );
}

function activityParts(item: {
  title: string;
  name?: string;
  event_title?: string | null;
}) {
  if (item.name) {
    return {
      who: item.name,
      what: item.event_title ? `registered for ${item.event_title}` : "registered",
    };
  }
  const match = item.title.match(/^(.*?)\s+registered for\s+(.*)$/i);
  if (match) return { who: match[1], what: `registered for ${match[2]}` };
  return { who: item.title, what: null };
}

function EventPerformanceCard({ row }: { row: FunnelRow }) {
  const rate = row.registrations ? Math.round((row.checked_in / row.registrations) * 100) : 0;
  const stripe =
    row.status === "published"
      ? "bg-success"
      : row.status === "draft"
        ? "bg-warning"
        : row.status === "cancelled"
          ? "bg-danger"
          : "bg-muted/50";

  return (
    <Link
      href={`${sitePaths.events}/${row.id}`}
      className="surface-panel card-hover group relative overflow-hidden p-5"
    >
      <span className={cn("absolute inset-y-0 left-0 w-[3px]", stripe)} />
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-bold text-ink group-hover:text-primary">{row.title}</p>
        <div className="flex shrink-0 items-center gap-1.5">
          <Badge tone={statusTone(row.status)}>{row.status}</Badge>
          <IconChevron size={14} className="-rotate-90 text-muted/70" />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <StageStat label="Registered" value={row.registrations} />
        <StageStat label="Confirmed" value={row.confirmed} />
        <StageStat label="Checked in" value={row.checked_in} tone="success" />
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-muted">Attendance</span>
          <span className="text-[13px] font-extrabold tabular-nums text-ink">{rate}%</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas">
          <span className="block h-full rounded-full bg-success" style={{ width: `${rate}%` }} />
        </div>
      </div>
    </Link>
  );
}

function StageStat({
  label,
  value,
  tone = "ink",
}: {
  label: string;
  value: number;
  tone?: "ink" | "success";
}) {
  return (
    <div className="rounded-xl bg-canvas px-3 py-2.5">
      <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</p>
      <p className={cn("mt-1 text-xl font-extrabold tabular-nums leading-none", tone === "success" ? "text-emerald-700" : "text-ink")}>
        {value}
      </p>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
      <path d="M5 12.5 10 17.5 19 7.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
      <Skeleton className="h-40 rounded-xl" />
    </div>
  );
}
