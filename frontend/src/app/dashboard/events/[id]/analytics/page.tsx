"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { eventApi, type EventAnalytics } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { useEventWorkspace } from "@/components/events/EventWorkspace";
import { eventPath } from "@/lib/event-nav";
import {
  AnalyticsLegend,
  CheckInGauge,
  CollegeList,
  FunnelStages,
  ParticipationChart,
  TicketMixList,
} from "@/components/events/EventAnalyticsViews";
import { Button, EmptyState, Panel, Skeleton, StatCard } from "@/components/ui";
import { IconChart, IconQr, IconTickets } from "@/components/icons";

export default function EventAnalyticsPage() {
  const { id } = useParams<{ id: string }>();
  const { token, club } = useAuthStore();
  const { event } = useEventWorkspace();
  const [data, setData] = useState<EventAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token || !club) return;
    let cancelled = false;
    eventApi
      .analytics(token, club.id, Number(id))
      .then((r) => {
        if (!cancelled) setData(r.data);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, id]);

  if (loading && !data) {
    return (
      <main className="page-main page-stack">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-[6.75rem]" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="animate-rise page-main">
        <EmptyState
          icon={<IconChart size={18} />}
          title="Analytics unavailable"
          body="Could not load event analytics. Try again in a moment."
        />
      </main>
    );
  }

  const stats = data.stats;
  const hasChartData = data.series.some((point) => point.registrations > 0 || point.checkins > 0);
  const funnelStages = data.funnel
    .filter((row) => row.id !== "waitlisted" || row.count > 0)
    .map((row) => ({
      label: row.label,
      value: row.count,
      color:
        row.id === "checked_in" || row.id === "certified"
          ? "bg-success"
          : row.id === "confirmed"
            ? "bg-primary/65"
            : "bg-primary",
    }));

  return (
    <main className="animate-rise page-main page-stack">
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Registered"
          value={stats.registered}
          caption={`${stats.pending} pending · ${stats.waitlisted} waitlisted`}
          href={eventPath(id, "/registrations")}
        />
        <StatCard
          label="Confirmed"
          value={stats.confirmed}
          caption={`${stats.cancelled} cancelled · ${stats.rejected} declined`}
          href={eventPath(id, "/registrations")}
        />
        <StatCard
          label="Check-in rate"
          value={`${stats.checkin_rate}%`}
          caption={`${stats.checked_in} checked in`}
          href={eventPath(id, "/check-in")}
        />
        <StatCard
          label="Certificates"
          value={stats.certified}
          caption={`${stats.emails_sent} emails · ${stats.winners} winners`}
          href={eventPath(id, "/certificates")}
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <Panel
          title="Participation"
          subtitle={event?.title ? `Activity for ${event.title}` : "Daily registrations and check-ins"}
          action={<AnalyticsLegend />}
        >
          {hasChartData ? (
            <ParticipationChart points={data.series.slice(-21)} />
          ) : (
            <EmptyState
              className="py-12"
              icon={<IconChart size={18} />}
              title="No activity yet"
              body="Share the registration link to start collecting daily participation data."
              action="Open registrations"
              href={eventPath(id, "/registrations")}
            />
          )}
        </Panel>

        <Panel title="Conversion" subtitle="How sign-ups become attendees">
          <div className="flex items-center gap-4">
            <CheckInGauge value={stats.checkin_rate} />
            <div className="min-w-0 space-y-1.5">
              <p className="text-sm font-semibold text-muted">Attendance rate</p>
              <p className="text-sm leading-relaxed text-muted">
                <span className="font-bold text-ink">{stats.checked_in}</span> of{" "}
                <span className="font-bold text-ink">{stats.confirmed}</span> confirmed guests checked in.
              </p>
              {stats.capacity != null ? (
                <p className="text-[13px] text-muted">
                  <span className="font-bold text-ink">{stats.remaining_capacity ?? 0}</span> of {stats.capacity}{" "}
                  seats left
                </p>
              ) : null}
            </div>
          </div>
          <div className="mt-5 border-t border-line pt-4">
            <FunnelStages stages={funnelStages} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
            <Button href={eventPath(id, "/check-in")} size="sm" variant="secondary">
              <IconQr size={14} />
              Check-in
            </Button>
            <Button href={eventPath(id, "/registrations")} size="sm" variant="ghost">
              <IconTickets size={14} />
              Registrations
            </Button>
          </div>
        </Panel>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Panel title="Ticket mix" subtitle="Confirmed seats by ticket type">
          <TicketMixList tickets={data.tickets} />
        </Panel>
        <Panel title="Colleges" subtitle="Confirmed guests by college">
          <CollegeList colleges={data.colleges} />
        </Panel>
      </section>
    </main>
  );
}
