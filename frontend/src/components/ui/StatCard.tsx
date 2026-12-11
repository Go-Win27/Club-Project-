import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function StatCard({
  label,
  value,
  caption,
  href,
  onClick,
  emphasize,
  active,
}: {
  label: string;
  value: string | number;
  caption?: string;
  href?: string;
  onClick?: () => void;
  emphasize?: boolean;
  active?: boolean;
}) {
  const numeric =
    typeof value === "number" || (typeof value === "string" && /^[\d.,%+\-]+$/.test(value.trim()));

  const inner = (
    <>
      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">{label}</p>
      <p
        className={cn(
          "mt-2.5 leading-none tracking-tight",
          numeric ? "text-2xl font-extrabold tabular-nums" : "text-lg font-bold",
          emphasize ? "text-warning" : "text-ink",
        )}
      >
        {value}
      </p>
      {caption ? <p className="mt-2 text-[13px] font-medium leading-snug text-muted">{caption}</p> : null}
    </>
  );

  const className = cn(
    "surface-panel flex min-h-[6.75rem] flex-col p-5 text-left",
    (href || onClick) && "card-hover",
    active && "border-primary/40 shadow-[var(--shadow-sm)]",
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={className}>
        {inner}
      </button>
    );
  }

  if (href) {
    if (href.startsWith("http")) {
      return (
        <a href={href} className={className} target="_blank" rel="noreferrer">
          {inner}
        </a>
      );
    }
    return (
      <Link href={href} className={className}>
        {inner}
      </Link>
    );
  }

  return <div className={className}>{inner}</div>;
}

export function ListRow({
  leading,
  title,
  subtitle,
  trailing,
  href,
  onClick,
}: {
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  href?: string;
  onClick?: () => void;
}) {
  const className = cn(
    "flex min-h-14 w-full items-center justify-between gap-3.5 px-4 py-3 text-left",
    (href || onClick) && "transition hover:bg-canvas/70",
  );
  const body = (
    <>
      <div className="flex min-w-0 items-center gap-3.5">
        {leading}
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-ink">{title}</div>
          {subtitle ? <div className="mt-0.5 truncate text-[13px] text-muted">{subtitle}</div> : null}
        </div>
      </div>
      {trailing ? <div className="shrink-0">{trailing}</div> : null}
    </>
  );

  if (href) {
    if (href.startsWith("http")) {
      return (
        <a href={href} className={className} target="_blank" rel="noreferrer">
          {body}
        </a>
      );
    }
    return (
      <Link href={href} className={className}>
        {body}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={className}>
        {body}
      </button>
    );
  }

  return <div className={className}>{body}</div>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-2xl bg-line/80", className)} />;
}
