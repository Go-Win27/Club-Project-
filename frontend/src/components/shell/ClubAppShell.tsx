"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ApiError, authApi, firstError } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { sitePaths } from "@/lib/site";
import { loginHref } from "@/lib/auth-redirect";
import { canOpenClubOs } from "@/lib/club-access";
import { clubAllNav, clubMoreNav, clubPrimaryNav, isNavActive, requiredNavPermission } from "@/lib/club-nav";
import { isEventWorkspacePath } from "@/lib/event-nav";
import { DashboardSidebar } from "@/components/dashboard/DashboardSidebar";
import { IconChevron, IconMore } from "@/components/icons";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Sheet, Toast } from "@/components/ui/Sheet";
import { cn } from "@/lib/cn";

export function ClubAppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const {
    token,
    user,
    club,
    clubs,
    roles,
    permissions,
    _hasHydrated,
    setSession,
    applyClubSwitch,
    clearSession,
    hasPermission,
  } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [moreOpen, setMoreOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  useEffect(() => {
    if (!_hasHydrated) return;
    if (token) return;
    setLoading(false);
    router.replace(loginHref({ mode: "club", next: pathname }));
  }, [_hasHydrated, token, pathname, router]);

  useEffect(() => {
    if (!_hasHydrated || !token) return;

    // Persisted session is enough to paint Club OS — never blank the shell while /auth/me retries.
    if (user && club) setLoading(false);

    let cancelled = false;
    authApi
      .me(token, club?.id)
      .then((res) => {
        if (!cancelled) setSession(res.data);
      })
      .catch((err) => {
        if (cancelled) return;
        // Only force logout on an invalid/expired token — keep session on network/API blips
        if (err instanceof ApiError && err.status === 401) {
          clearSession();
          router.replace(loginHref({ mode: "club", next: pathname }));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pathname only for 401 redirect; avoid /me on every nav
  }, [_hasHydrated, token, router, setSession, clearSession, club?.id]);

  async function logout() {
    if (token) {
      try {
        await authApi.logout(token);
      } catch {
        /* still clear */
      }
    }
    clearSession();
    router.push(sitePaths.loginClub);
  }

  async function switchClub(clubId: number) {
    if (!token) return;
    setSwitchError(null);
    try {
      const res = await authApi.switchClub(token, clubId);
      applyClubSwitch(res.data);
      setSwitcherOpen(false);
      router.refresh();
    } catch (err) {
      setSwitchError(firstError(err));
    }
  }

  // Cached session paints immediately; only block when we have a token but no user/club yet.
  if (!_hasHydrated || (loading && !(user && club))) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-canvas text-muted">
        <div className="text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-sm font-extrabold text-white">
            SC
          </div>
          <p className="mt-3 text-sm font-semibold">Loading club workspace...</p>
        </div>
      </main>
    );
  }

  if (!club) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-canvas p-5">
        <div className="surface-panel max-w-md p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-lg font-extrabold text-primary">
            SC
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-ink">No active club</h1>
          <p className="mt-2 text-sm text-muted">
            You are logged in as <strong>{user?.email}</strong>, but you don&apos;t belong to an active club workspace yet.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Button href={sitePaths.partnership}>Start your club</Button>
            <Button href={sitePaths.me} variant="secondary">
              My tickets &amp; profile
            </Button>
          </div>
        </div>
      </main>
    );
  }

  if (!canOpenClubOs({ club, roles, permissions })) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-canvas p-5">
        <div className="surface-panel max-w-md p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-lg font-extrabold text-primary">
            SC
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-ink">No dashboard access</h1>
          <p className="mt-2 text-sm text-muted">
            You belong to <strong>{club.name}</strong> as a member, but you have not been given Club OS access. Use
            student login for tickets and memberships, or ask a club admin to grant modules like create events.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Button href={sitePaths.me}>My tickets &amp; profile</Button>
            <Button variant="secondary" onClick={logout}>
              Log out
            </Button>
          </div>
        </div>
      </main>
    );
  }

  const allowed = (permission: string | null) => !permission || permissions.includes(permission) || hasPermission(permission);
  const needed = requiredNavPermission(pathname);
  const blocked = Boolean(needed && !allowed(needed));
  const primary = clubPrimaryNav.filter((item) => allowed(item.permission));
  const more = clubMoreNav.filter((item) => allowed(item.permission));
  const all = clubAllNav.filter((item) => allowed(item.permission));
  const moreActive = more.some((item) => isNavActive(pathname, item.href));
  const sidebarItems = all.map((item) => ({
    href: item.href,
    label: item.label,
    icon: item.icon,
    active: isNavActive(pathname, item.href),
  }));

  return (
    <div className="app-shell dashboard-shell">
      <DashboardSidebar
        clubName={club.name}
        clubCollege={club.college_name}
        clubs={clubs}
        activeClubId={club.id}
        userName={user?.name ?? "Member"}
        userRoles={roles}
        items={sidebarItems}
        onLogout={logout}
        onSwitchClub={switchClub}
        preferIcons={isEventWorkspacePath(pathname)}
      />

      <div className="min-w-0">
        <header className="app-safe-top sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur md:hidden">
          <div className="flex items-center justify-between gap-3 px-4" style={{ minHeight: "var(--app-bar-h)" }}>
            <button
              type="button"
              onClick={() => (clubs.length > 1 ? setSwitcherOpen(true) : undefined)}
              className="flex min-w-0 items-center gap-2 rounded-lg py-1 text-left"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-extrabold text-white">
                {club.name[0]}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-extrabold leading-tight text-ink">{club.name}</span>
                <span className="block text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
                  {clubs.length > 1 ? "Switch club" : "Club OS"}
                </span>
              </span>
              {clubs.length > 1 ? <IconChevron size={16} className="shrink-0 rotate-90 text-muted" /> : null}
            </button>

            <Link href={sitePaths.me} className="tap-target flex items-center justify-end">
              <Avatar src={user?.avatar_url} name={user?.name} size="md" />
            </Link>
          </div>
        </header>

        <div className="club-main min-w-0">
          {blocked ? (
            <main className="page-main">
              <div className="surface-panel mx-auto max-w-md p-8 text-center">
                <h1 className="text-xl font-extrabold text-ink">No access to this module</h1>
                <p className="mt-2 text-sm text-muted">
                  Your role in {club.name} does not include this part of Club OS. Ask an admin to grant it from Members.
                </p>
                <Button className="mt-6" href={sitePaths.dashboard}>
                  Back to dashboard
                </Button>
              </div>
            </main>
          ) : (
            children
          )}
        </div>
      </div>

      <nav className="app-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 backdrop-blur md:hidden">
        <div className="grid" style={{ gridTemplateColumns: `repeat(${primary.length + 1}, minmax(0, 1fr))` }}>
          {primary.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-bold leading-none transition-colors",
                  active ? "text-primary" : "text-muted",
                )}
                style={{ minHeight: "var(--bottom-nav-h)" }}
              >
                {active ? <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-primary" /> : null}
                <Icon size={22} />
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={cn(
              "relative flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-bold leading-none transition-colors",
              moreActive ? "text-primary" : "text-muted",
            )}
            style={{ minHeight: "var(--bottom-nav-h)" }}
          >
            {moreActive ? <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-primary" /> : null}
            <IconMore size={22} />
            <span>More</span>
          </button>
        </div>
      </nav>

      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title="More" subtitle={club.name}>
        <div className="grid gap-1">
          {more.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium",
                  active ? "bg-primary-soft text-primary" : "text-ink hover:bg-canvas",
                )}
              >
                <Icon size={18} />
                {item.label}
                <IconChevron className="ml-auto opacity-40" size={16} />
              </Link>
            );
          })}
          <Link
            href={sitePaths.me}
            onClick={() => setMoreOpen(false)}
            className="flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-ink hover:bg-canvas"
          >
            My tickets &amp; profile
          </Link>
          <button type="button" onClick={logout} className="flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-danger">
            Log out
          </button>
          <button
            type="button"
            onClick={async () => {
              if (token) {
                try {
                  await authApi.logoutAll(token);
                } catch {
                  /* still clear */
                }
              }
              clearSession();
              router.push(sitePaths.loginClub);
            }}
            className="flex min-h-11 items-center rounded-xl px-3 text-sm font-medium text-muted"
          >
            Log out all devices
          </button>
        </div>
      </Sheet>

      <Sheet open={switcherOpen && clubs.length > 1} onClose={() => setSwitcherOpen(false)} title="Switch club">
        <div className="grid gap-1">
          {clubs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => switchClub(item.id)}
              className={cn(
                "flex min-h-11 items-center rounded-xl px-3 text-left text-sm font-semibold",
                item.id === club.id ? "bg-primary text-white" : "hover:bg-canvas",
              )}
            >
              {item.name}
            </button>
          ))}
        </div>
      </Sheet>
      <Toast message={switchError} tone="danger" />
    </div>
  );
}
