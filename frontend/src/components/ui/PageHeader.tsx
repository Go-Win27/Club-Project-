import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./Button";

export function EmptyState({
  title,
  body,
  action,
  href,
  onAction,
  icon,
  className,
}: {
  title: string;
  body?: string;
  action?: string;
  href?: string;
  onAction?: () => void;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-2xl border border-dashed border-line bg-white/70 px-6 py-14 text-center", className)}>
      {icon ? (
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary-soft text-primary">{icon}</div>
      ) : null}
      <p className="text-base font-extrabold tracking-tight text-ink">{title}</p>
      {body ? <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted">{body}</p> : null}
      {action && href ? (
        <Button href={href} className="mt-5">
          {action}
        </Button>
      ) : action && onAction ? (
        <Button className="mt-5" onClick={onAction}>
          {action}
        </Button>
      ) : null}
    </div>
  );
}

export function PageHeader({
  kicker,
  title,
  subtitle,
  actions,
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="club-page-header sticky z-20 border-b border-line bg-white/95 px-5 py-4 backdrop-blur sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
        <div className="min-w-0">
          {kicker ? <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">{kicker}</p> : null}
          <h1 className="truncate text-xl font-bold tracking-tight text-ink sm:text-[1.625rem]">{title}</h1>
          {subtitle ? <p className="mt-1 text-sm leading-snug text-muted">{subtitle}</p> : null}
        </div>
        {actions ? (
          <div className="flex w-full shrink-0 items-center gap-2.5 overflow-x-auto pb-0.5 sm:w-auto sm:justify-end sm:overflow-visible [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {actions}
          </div>
        ) : null}
      </div>
    </header>
  );
}
