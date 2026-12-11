"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { eventApi, firstError, type EventItem } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { eventIcons, eventNavGroups, eventPath, eventSetupPath, isEventNavActive, type EventNavGroup } from "@/lib/event-nav";
import { sitePaths } from "@/lib/site";
import { Badge, Skeleton, Toast, statusTone } from "@/components/ui";
import { IconChevron, IconMenu, IconMore } from "@/components/icons";
import { EventPublicLinkActions } from "@/components/events/EventPublicLinkActions";
import { cn } from "@/lib/cn";
import { useLockBodyScroll } from "@/lib/use-lock-body-scroll";

type WorkspaceValue = {
  event: EventItem | null;
  reload: () => Promise<void>;
  setEvent: (event: EventItem) => void;
};

const EventWorkspaceContext = createContext<WorkspaceValue>({
  event: null,
  reload: async () => undefined,
  setEvent: () => undefined,
});

export function useEventWorkspace() {
  return useContext(EventWorkspaceContext);
}

function itemCount(event: EventItem, href: string) {
  if (href === "/registrations") {
    const pending = event.pending_count ?? 0;
    return pending > 0 ? pending : null;
  }
  if (href === "/check-in") return event.checked_in_count ?? null;
  return null;
}

function EventSubNav({
  event,
  groups,
  pathname,
  onNavigate,
  footer,
  className,
}: {
  event: EventItem;
  groups: EventNavGroup[];
  pathname: string;
  onNavigate?: () => void;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <nav className={cn("flex h-full min-h-0 flex-col bg-white", className)} aria-label="Event sections">
      <div className="shrink-0 border-b border-line px-4 py-4">
        <Link
          href={sitePaths.events}
          onClick={onNavigate}
          className="mb-2.5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-primary"
        >
          <IconChevron size={14} className="rotate-90" />
          All events
        </Link>
        <p className="truncate text-[15px] font-extrabold tracking-tight text-ink">{event.title}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge tone={statusTone(event.status)}>{event.status}</Badge>
          {event.status === "cancelled" ? (
            <span className="text-[11px] font-semibold text-danger">Closed</span>
          ) : null}
          {event.is_live ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-primary">
              <span className="h-1.5 w-1.5 animate-live-breathe rounded-full bg-primary" />
              Live
            </span>
          ) : null}
        </div>
        <p className="mt-2 truncate text-[13px] text-muted">
          {event.venue || "Venue TBA"} · {event.confirmed_count ?? 0} confirmed
        </p>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4">
        {groups.map((group) => (
          <div key={group.id} className="space-y-1.5">
            <p className="px-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-muted/80">{group.label}</p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = eventIcons[item.href] ?? IconMore;
                const active = isEventNavActive(pathname, String(event.id), item.href);
                const count = itemCount(event, item.href);
                return (
                  <Link
                    key={item.href || "overview"}
                    href={eventPath(event.id, item.href)}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-10 items-center gap-2.5 rounded-xl px-2.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-primary-soft text-primary"
                        : "text-ink hover:bg-canvas hover:text-ink",
                    )}
                  >
                    <Icon
                      size={17}
                      className={cn("shrink-0", active ? "text-primary" : "text-muted")}
                    />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {count != null && count > 0 ? (
                      <span
                        className={cn(
                          "rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums",
                          active ? "bg-primary/15 text-primary" : "bg-primary-soft text-primary",
                        )}
                      >
                        {count}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {footer ? <div className="shrink-0 border-t border-line p-2.5">{footer}</div> : null}
    </nav>
  );
}

function SideDrawer({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] md:hidden">
      <button type="button" aria-label="Close menu" className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <aside className="app-safe-top absolute inset-y-0 left-0 flex w-[min(20rem,86vw)] flex-col overflow-hidden bg-white shadow-[var(--shadow-lg)]">
        <div className="flex shrink-0 items-center justify-between border-b border-line px-4 py-3">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">Event menu</p>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-canvas hover:text-ink"
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
      </aside>
    </div>
  );
}

export function EventWorkspace({ children }: { children: ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const { token, club, permissions, hasPermission } = useAuthStore();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!token || !club) return;
    const res = await eventApi.show(token, club.id, Number(id));
    setEvent(res.data);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, id]);

  useEffect(() => {
    setError(null);
    reload().catch((err) => {
      const msg = firstError(err);
      if (msg) setError(msg);
    });
  }, [reload]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!event) return;
    if (event.status === "draft" && !pathname.includes("/setup")) {
      router.replace(eventSetupPath(event.id));
    }
  }, [event, pathname, router]);

  const allowed = useCallback(
    (permission: string | null) => !permission || permissions.includes(permission) || hasPermission(permission),
    [permissions, hasPermission],
  );

  const groups = useMemo(
    () =>
      eventNavGroups
        .map((group) => ({
          ...group,
          items: group.items.filter((item) => {
            if (!allowed(item.permission)) return false;
            if (item.href === "/setup" && event && event.status !== "draft") return false;
            return true;
          }),
        }))
        .filter((group) => group.items.length > 0),
    [allowed, event],
  );

  const currentItem = useMemo(() => {
    for (const group of groups) {
      for (const item of group.items) {
        if (isEventNavActive(pathname, String(id), item.href)) return item;
      }
    }
    return groups[0]?.items[0] ?? null;
  }, [groups, pathname, id]);

  const isRegistrationDetail = /\/registrations\/\d+\/?$/.test(pathname);
  const isSetup = pathname.includes("/setup");

  if (!event) {
    return (
      <main className="page-main page-stack">
        <Skeleton className="h-16" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-[5.5rem]" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
        </div>
      </main>
    );
  }

  const showEventNav = event.status !== "draft";
  const headerTitle = isRegistrationDetail ? "Registration" : isSetup ? "Setup" : (currentItem?.label ?? "Overview");

  if (event.status === "draft" && !isSetup) {
    return (
      <EventWorkspaceContext.Provider value={{ event, reload, setEvent }}>
        <main className="page-main page-stack">
          <Skeleton className="h-16" />
          <Skeleton className="h-72" />
        </main>
      </EventWorkspaceContext.Provider>
    );
  }

  const backFooter = (
    <button
      type="button"
      className="flex min-h-11 w-full items-center rounded-xl px-3 text-sm font-medium text-muted hover:bg-canvas hover:text-ink"
      onClick={() => {
        setMenuOpen(false);
        router.push(sitePaths.events);
      }}
    >
      Back to events
    </button>
  );

  return (
    <EventWorkspaceContext.Provider value={{ event, reload, setEvent }}>
      <div className={cn("event-workspace", !showEventNav && "event-workspace--wide")}>
        {showEventNav ? (
          <aside className="event-workspace-nav hidden md:flex">
            <EventSubNav event={event} groups={groups} pathname={pathname} className="h-full" footer={backFooter} />
          </aside>
        ) : null}

        <div className="event-workspace-main">
          {showEventNav ? (
          <header className="sticky z-20 shrink-0 border-b border-line bg-white/95 backdrop-blur club-page-header">
            <div className="flex items-center justify-between gap-3 px-5 py-3 sm:px-6 lg:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line text-muted hover:bg-canvas hover:text-ink md:hidden"
                  onClick={() => setMenuOpen(true)}
                  aria-label="Open event menu"
                >
                  <IconMenu size={18} />
                </button>
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-bold uppercase tracking-[0.12em] text-muted md:hidden">
                    {event.title}
                  </p>
                  <h1 className="truncate text-xl font-bold tracking-tight text-ink">
                    {headerTitle}
                  </h1>
                  <p className="mt-0.5 hidden truncate text-[13px] text-muted sm:block md:hidden">
                    {event.venue || "Venue TBA"} · {event.confirmed_count ?? 0} confirmed
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {event.public_url ? (
                  <EventPublicLinkActions
                    url={event.public_url}
                    compact
                    onCopied={() => setMessage("Link copied.")}
                  />
                ) : null}
              </div>
            </div>
          </header>
          ) : null}

          <div className="event-workspace-scroll">
            {error || message ? (
              <div className="px-5 pt-4 sm:px-6 lg:px-8">
                <Toast message={error} tone="danger" />
                <Toast message={message} />
              </div>
            ) : null}

            {children}
          </div>
        </div>
      </div>

      {showEventNav ? (
        <SideDrawer open={menuOpen} onClose={() => setMenuOpen(false)}>
          <EventSubNav
            event={event}
            groups={groups}
            pathname={pathname}
            onNavigate={() => setMenuOpen(false)}
            className="h-full"
            footer={backFooter}
          />
        </SideDrawer>
      ) : null}
    </EventWorkspaceContext.Provider>
  );
}
