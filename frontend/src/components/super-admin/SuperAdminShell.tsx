"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useState,
  useTransition,
  type ComponentType,
  type FormEvent,
  type ReactNode,
  type SVGProps,
} from "react";
import {
  IconChart,
  IconClubs,
  IconClose,
  IconEmails,
  IconHandshake,
  IconInvite,
  IconLock,
  IconMembers,
  IconMenu,
  IconSettings,
  IconSupport,
} from "@/components/icons";
import { Button, Field, Input } from "@/components/ui";
import { cn } from "@/lib/cn";
import { firstError, isTransientApiError, ApiError } from "@/lib/api";
import { sitePaths } from "@/lib/site";
import {
  fetchPlatformOverview,
  isSuperAdminUnlocked,
  lockSuperAdmin,
  unlockSuperAdmin,
} from "@/lib/super-admin";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const NAV: {
  href: string;
  label: string;
  icon: ComponentType<IconProps>;
  match?: "exact";
}[] = [
  { href: sitePaths.superAdmin, label: "Overview", icon: IconChart, match: "exact" },
  { href: sitePaths.superAdminPartnerships, label: "Partnerships", icon: IconHandshake },
  { href: sitePaths.superAdminInvites, label: "Invites", icon: IconInvite },
  { href: sitePaths.superAdminClubs, label: "Clubs", icon: IconClubs },
  { href: sitePaths.superAdminUsers, label: "Users", icon: IconMembers },
  { href: sitePaths.superAdminEmail, label: "Email", icon: IconEmails },
  { href: sitePaths.superAdminSupport, label: "Support", icon: IconSupport },
  { href: sitePaths.superAdminSystem, label: "System", icon: IconSettings },
];

function navActive(pathname: string, href: string, match?: "exact") {
  if (match === "exact") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavItem({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: ComponentType<IconProps>;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      title={label}
      aria-current={active ? "page" : undefined}
      aria-label={label}
      className={cn(
        "group flex items-center justify-center gap-2.5 rounded-2xl px-2 py-1.5 text-[13px] font-bold transition lg:justify-start lg:px-2.5",
        active
          ? "bg-primary text-white shadow-[0_6px_14px_-10px_color-mix(in_oklab,var(--primary)_80%,transparent)]"
          : "text-muted hover:bg-canvas hover:text-ink",
      )}
    >
      <span
        className={cn(
          "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl transition",
          active
            ? "bg-white/15 text-white"
            : "bg-canvas text-muted group-hover:bg-primary-soft group-hover:text-primary",
        )}
      >
        <Icon size={15} />
      </span>
      <span className="hidden truncate lg:inline">{label}</span>
    </Link>
  );
}

export function SuperAdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [unlocked, setUnlocked] = useState(false);
  const [checking, setChecking] = useState(true);
  const [navOpen, setNavOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;

    async function verifySession() {
      if (!isSuperAdminUnlocked()) {
        if (!cancelled) setChecking(false);
        return;
      }
      // Paint immediately from sessionStorage — never block on overview under Hostinger load.
      if (!cancelled) {
        setUnlocked(true);
        setChecking(false);
      }
      try {
        await fetchPlatformOverview();
      } catch (err) {
        if (cancelled) return;
        const unauthorized =
          err instanceof ApiError && (err.status === 401 || err.code === "MONITOR_UNAUTHORIZED");
        if (unauthorized) {
          lockSuperAdmin();
          setUnlocked(false);
        }
      }
    }

    void verifySession();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  function onUnlock(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const pw = password.trim();
    startTransition(() => {
      void fetchPlatformOverview(pw)
        .then(() => {
          unlockSuperAdmin(pw);
          setUnlocked(true);
        })
        .catch((err) => {
          if (isTransientApiError(err)) {
            setError("Still connecting — tap Enter again.");
            return;
          }
          const msg = firstError(err);
          if (msg) setError(msg);
        });
    });
  }

  function onLock() {
    lockSuperAdmin();
    setUnlocked(false);
    setPassword("");
  }

  const activeLabel = NAV.find((n) => navActive(pathname, n.href, n.match))?.label ?? "Control";

  if (checking) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-canvas px-4">
        <p className="text-sm font-semibold text-muted">Loading…</p>
      </main>
    );
  }

  if (!unlocked) {
    return (
      <main className="relative min-h-dvh overflow-hidden bg-canvas px-4 py-10 sm:px-6">
        <div
          className="pointer-events-none absolute inset-0 opacity-80"
          style={{
            background:
              "radial-gradient(ellipse 80% 50% at 10% -10%, color-mix(in oklab, var(--primary) 18%, transparent), transparent 55%), radial-gradient(ellipse 60% 40% at 90% 0%, color-mix(in oklab, var(--ink) 8%, transparent), transparent 50%)",
          }}
        />
        <div className="relative mx-auto w-full max-w-md">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-sm font-extrabold text-white shadow-sm">
            SA
          </div>
          <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.14em] text-muted">SkillCrunch Campus</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">Super Admin</h1>
          <p className="mt-2 text-sm text-muted">
            Platform control center. Enter the password to continue.
          </p>
          <form onSubmit={onUnlock} className="mt-8 space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-sm">
            <Field label="Password">
              <Input
                type="password"
                inputMode="numeric"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                autoFocus
              />
            </Field>
            {error ? <p className="text-sm font-semibold text-danger">{error}</p> : null}
            <Button type="submit" disabled={pending || !password.trim()} className="w-full">
              {pending ? "Checking…" : "Enter"}
            </Button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <div className="flex min-h-dvh bg-canvas text-ink">
      <aside className="sticky top-0 hidden h-dvh w-[76px] shrink-0 flex-col border-r border-line bg-surface md:flex lg:w-60">
        <div className="border-b border-line px-3 py-4 lg:px-5">
          <div className="flex items-center justify-center gap-3 lg:justify-start">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-[11px] font-extrabold tracking-wide text-white shadow-sm">
              SA
            </span>
            <div className="hidden min-w-0 lg:block">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">Campus</p>
              <p className="truncate text-[15px] font-extrabold tracking-tight text-ink">Super Admin</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-2.5 lg:px-3" aria-label="Super Admin">
          <ul className="space-y-2">
            {NAV.map((item) => {
              const active = navActive(pathname, item.href, item.match);
              return (
                <li key={item.href}>
                  <NavItem href={item.href} label={item.label} icon={item.icon} active={active} />
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-line p-2 lg:p-3">
          <button
            type="button"
            onClick={onLock}
            title="Lock"
            aria-label="Lock Super Admin"
            className={cn(
              "group flex w-full items-center gap-2.5 rounded-2xl px-2 py-1.5 text-[13px] font-bold text-muted transition hover:bg-canvas hover:text-ink lg:px-2.5",
              "justify-center lg:justify-start",
            )}
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-canvas text-muted transition group-hover:bg-primary-soft group-hover:text-primary">
              <IconLock size={15} />
            </span>
            <span className="hidden lg:inline">Lock</span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur md:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-[11px] font-extrabold text-white">
              SA
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">Super Admin</p>
              <p className="truncate text-sm font-extrabold text-ink">{activeLabel}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button type="button" size="sm" variant="secondary" onClick={() => setNavOpen(true)} aria-label="Open menu">
              <IconMenu size={16} />
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={onLock} aria-label="Lock">
              <IconLock size={16} />
            </Button>
          </div>
        </header>

        {navOpen ? (
          <div className="fixed inset-0 z-40 md:hidden">
            <button
              type="button"
              className="absolute inset-0 bg-ink/40"
              aria-label="Close menu"
              onClick={() => setNavOpen(false)}
            />
            <div className="absolute inset-y-0 right-0 flex w-[min(100%,20rem)] flex-col bg-surface shadow-xl">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">Campus</p>
                  <p className="font-extrabold text-ink">Navigate</p>
                </div>
                <Button type="button" size="sm" variant="ghost" onClick={() => setNavOpen(false)} aria-label="Close">
                  <IconClose size={16} />
                </Button>
              </div>
              <nav className="flex-1 overflow-y-auto p-3" aria-label="Mobile Super Admin">
                <ul className="space-y-2">
                  {NAV.map((item) => {
                    const active = navActive(pathname, item.href, item.match);
                    return (
                      <li key={item.href}>
                        <NavItem href={item.href} label={item.label} icon={item.icon} active={active} />
                      </li>
                    );
                  })}
                </ul>
              </nav>
              <div className="border-t border-line p-3">
                <button
                  type="button"
                  onClick={onLock}
                  className="flex w-full items-center gap-2.5 rounded-2xl px-2.5 py-1.5 text-[13px] font-bold text-muted transition hover:bg-canvas hover:text-ink"
                >
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-canvas">
                    <IconLock size={15} />
                  </span>
                  Lock session
                </button>
              </div>
            </div>
          </div>
        ) : null}

        <main
          className={cn(
            "min-h-0 flex-1",
            pathname.startsWith(sitePaths.superAdminEmail)
              ? "overflow-hidden p-0"
              : "overflow-y-auto px-4 py-5 sm:px-6 sm:py-6 lg:px-8",
          )}
        >
          <div
            className={cn(
              pathname.startsWith(sitePaths.superAdminEmail)
                ? "flex h-full min-h-0 w-full flex-col"
                : "mx-auto w-full max-w-5xl",
            )}
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
