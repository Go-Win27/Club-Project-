import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function CountPill({
  value,
  tone = "muted",
}: {
  value: number | string;
  tone?: "muted" | "primary" | "warning";
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 min-w-6 items-center justify-center rounded-md px-2 text-[11px] font-bold tabular-nums",
        tone === "warning" && "bg-warning/15 text-warning",
        tone === "primary" && "bg-primary-soft text-primary",
        tone === "muted" && "bg-canvas text-muted",
      )}
    >
      {value}
    </span>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
  count,
  accent,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  count?: number | string;
  accent?: boolean;
  className?: string;
}) {
  return (
    <header className={cn("flex items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          {accent ? <span className="h-2 w-2 animate-live-breathe rounded-full bg-primary" /> : null}
          <h2 className="text-base font-extrabold tracking-tight text-ink">{title}</h2>
          {count != null ? <CountPill value={count} tone={accent ? "primary" : "muted"} /> : null}
        </div>
        {subtitle ? <p className="mt-1 text-sm text-muted">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

export function Panel({
  title,
  subtitle,
  action,
  count,
  countTone,
  children,
  className,
  bodyClassName,
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  count?: number | string;
  countTone?: "muted" | "primary" | "warning";
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  const hasHead = Boolean(title || action || count != null);

  return (
    <section className={cn("surface-panel overflow-hidden", className)}>
      {hasHead ? (
        <header className="flex flex-col gap-2.5 border-b border-line/80 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="min-w-0">
            {title ? <h2 className="text-[15px] font-bold tracking-tight text-ink">{title}</h2> : null}
            {subtitle ? <p className="mt-0.5 text-sm text-muted">{subtitle}</p> : null}
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            {count != null ? <CountPill value={count} tone={countTone ?? "muted"} /> : null}
            {action}
          </div>
        </header>
      ) : null}
      <div className={bodyClassName ?? "p-5"}>{children}</div>
    </section>
  );
}
