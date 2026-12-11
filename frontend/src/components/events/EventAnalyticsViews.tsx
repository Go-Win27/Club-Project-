"use client";

import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import type { EventAnalytics } from "@/lib/api";

type SeriesPoint = { date: string; registrations: number; checkins: number };

export function AnalyticsLegend() {
  return (
    <div className="flex flex-wrap gap-3 text-[12px] font-semibold text-muted">
      <span className="inline-flex items-center gap-1.5">
        <i className="h-2 w-2 rounded-full bg-primary" /> Registrations
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i className="h-2 w-2 rounded-full bg-success" /> Check-ins
      </span>
    </div>
  );
}

export function CheckInGauge({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = 34;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="relative h-28 w-28 shrink-0">
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden>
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
        <p className="text-xl font-extrabold tabular-nums tracking-tight text-ink">{clamped}%</p>
        <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted">Rate</p>
      </div>
    </div>
  );
}

export function FunnelStages({
  stages,
}: {
  stages: { label: string; value: number; color: string }[];
}) {
  const total = Math.max(...stages.map((s) => s.value), 1);
  return (
    <div className="space-y-3">
      {stages.map((stage) => {
        const pct = Math.round((stage.value / total) * 100);
        return (
          <div key={stage.label}>
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[13px]">
              <span className="font-semibold text-ink">{stage.label}</span>
              <span className="tabular-nums font-bold text-muted">
                {stage.value}
                <span className="ml-1.5 font-medium text-muted/80">{pct}%</span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-canvas">
              <div
                className={cn("h-full rounded-full transition-[width] duration-300", stage.color)}
                style={{ width: `${Math.max(stage.value > 0 ? 4 : 0, pct)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ParticipationChart({ points }: { points: SeriesPoint[] }) {
  if (points.length === 0) return null;

  const peak = Math.max(...points.flatMap((point) => [point.registrations, point.checkins]), 1);
  const axisMax = niceMax(peak);
  const ticks = [axisMax, Math.round(axisMax / 2), 0];

  return (
    <div className="mt-1 flex gap-3">
      <div className="flex h-44 flex-col justify-between py-0.5 text-[11px] font-semibold tabular-nums text-muted sm:h-52">
        {ticks.map((tick) => (
          <span key={tick}>{tick}</span>
        ))}
      </div>

      <div className="min-w-0 flex-1">
        <div className="relative h-44 sm:h-52">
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
          <div className="absolute inset-0 flex items-end gap-1 sm:gap-1.5">
            {points.map((point) => (
              <div
                key={point.date}
                className="group relative flex h-full min-w-0 flex-1 items-end justify-center gap-[2px] sm:gap-[3px]"
              >
                <ChartBar
                  value={point.registrations}
                  max={axisMax}
                  className="bg-primary group-hover:bg-primary-hover"
                />
                <ChartBar
                  value={point.checkins}
                  max={axisMax}
                  className="bg-success/85 group-hover:bg-success"
                />
                <div className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-xl bg-ink px-3 py-2 text-[12px] font-semibold text-white shadow-lg group-hover:block">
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

export function TicketMixList({
  tickets,
}: {
  tickets: EventAnalytics["tickets"];
}) {
  if (tickets.length === 0) {
    return <p className="py-6 text-center text-sm text-muted">No ticket types yet.</p>;
  }

  const max = Math.max(...tickets.map((t) => t.confirmed || t.registrations), 1);

  return (
    <div className="space-y-3.5">
      {tickets.map((ticket) => {
        const value = ticket.confirmed;
        const pct = Math.round((value / max) * 100);
        return (
          <div key={ticket.id}>
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[13px]">
              <span className="truncate font-semibold text-ink">{ticket.name}</span>
              <span className="shrink-0 tabular-nums text-muted">
                <span className="font-bold text-ink">{value}</span>
                {ticket.capacity != null ? ` / ${ticket.capacity}` : " confirmed"}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-canvas">
              <div
                className="h-full rounded-full bg-primary transition-[width]"
                style={{ width: `${Math.max(value > 0 ? 4 : 0, pct)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function CollegeList({ colleges }: { colleges: EventAnalytics["colleges"] }) {
  if (colleges.length === 0) {
    return <p className="py-6 text-center text-sm text-muted">No college data yet.</p>;
  }

  const ranked = [...colleges].sort((a, b) => b.count - a.count).slice(0, 8);
  const max = Math.max(...ranked.map((c) => c.count), 1);

  return (
    <div className="space-y-3">
      {ranked.map((row) => (
        <div key={row.college} className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex justify-between gap-2 text-[13px]">
              <span className="truncate font-semibold text-ink">{row.college}</span>
              <span className="tabular-nums font-bold text-muted">{row.count}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-canvas">
              <div
                className="h-full rounded-full bg-primary/70"
                style={{ width: `${Math.max(8, Math.round((row.count / max) * 100))}%` }}
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function ChartBar({ value, max, className }: { value: number; max: number; className: string }) {
  const height = value === 0 ? 2 : Math.max(4, (value / max) * 100);
  return (
    <span
      className={cn("w-full max-w-[12px] rounded-t-[3px] transition-[height,background-color] duration-200 sm:max-w-[14px]", className)}
      style={{ height: `${height}%` }}
    />
  );
}

function niceMax(value: number) {
  if (value <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return nice * magnitude;
}

function shortDay(iso?: string) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
