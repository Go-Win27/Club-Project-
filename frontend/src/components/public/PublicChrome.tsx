"use client";

import { useState, type ReactNode, Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuthStore } from "@/store/auth";
import { canOpenClubOs } from "@/lib/club-access";
import { headerNav } from "@/lib/nav";
import { meTab, sitePaths } from "@/lib/site";
import { BrandMark } from "@/components/BrandMark";
import { LegalLinksStrip } from "@/components/legal/LegalLinksStrip";
import { IconCertificates, IconClubs, IconProfile, IconTickets } from "@/components/icons";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { useIsClient } from "@/lib/use-is-client";

export function PublicChrome({
  children,
  stickyCta,
  stickyCtaHideFrom = "lg",
}: {
  children: ReactNode;
  stickyCta?: ReactNode;
  stickyCtaHideFrom?: "md" | "lg" | "never";
}) {
  const router = useRouter();
  const pathname = usePathname();
  const isClient = useIsClient();
  const { token, user, club, roles, permissions, _hasHydrated, clearSession } = useAuthStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const isLoggedIn = isClient && _hasHydrated && Boolean(token);
  const showClubOs = canOpenClubOs({ club, roles, permissions });
  const studentApp = pathname === sitePaths.me || pathname.startsWith("/t/");
  const showStudentNav = isLoggedIn && studentApp;

  function closeMenu() {
    setMenuOpen(false);
  }

  function handleLogout() {
    clearSession();
    closeMenu();
    router.push(studentApp ? sitePaths.loginStudent : sitePaths.login);
  }

  return (
    <div className="app-shell min-h-dvh bg-canvas">
      <header className="app-safe-top sticky top-0 z-50 border-b border-line/70 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-5">
          <BrandMark />

          {isLoggedIn ? (
            <div className="relative hidden shrink-0 md:block">
              <button
                type="button"
                onClick={() => setMenuOpen(!menuOpen)}
                className="flex min-h-11 items-center gap-2.5 rounded-full border border-line bg-canvas px-2 py-1"
              >
                <Avatar src={user?.avatar_url} name={user?.name} size="sm" />
                <span className="hidden max-w-[140px] truncate text-sm font-bold text-ink sm:inline">{user?.name ?? "Account"}</span>
              </button>
              {menuOpen ? (
                <>
                  <div className="fixed inset-0 z-10" onClick={closeMenu} />
                  <div className="absolute right-0 z-20 mt-2 w-56 rounded-2xl border border-line bg-white p-2 shadow-[var(--shadow-md)]">
                    <div className="mb-1 border-b border-line px-3 py-2.5">
                      <p className="truncate text-sm font-bold text-ink">{user?.name}</p>
                      <p className="truncate text-sm text-muted">{user?.email}</p>
                    </div>
                    <Link href={sitePaths.me} onClick={closeMenu} className="flex min-h-11 items-center rounded-xl px-3 text-sm font-bold text-ink hover:bg-canvas">
                      My tickets
                    </Link>
                    {showClubOs ? (
                      <Link href={sitePaths.dashboard} onClick={closeMenu} className="flex min-h-11 items-center rounded-xl px-3 text-sm font-bold text-ink hover:bg-canvas">
                        Club dashboard
                      </Link>
                    ) : null}
                    <button type="button" onClick={handleLogout} className="flex min-h-11 w-full items-center rounded-xl px-3 text-left text-sm font-bold text-danger hover:bg-red-50">
                      Log out
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          ) : (
            <div className="hidden shrink-0 items-center gap-1 md:flex">
              <Link
                href={sitePaths.loginStudent}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-ink/70 transition hover:bg-canvas hover:text-ink"
              >
                Student
              </Link>
              <Button href={sitePaths.loginClub} size="sm">
                Club login
              </Button>
            </div>
          )}

          <button
            type="button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[10px] border border-line bg-white text-ink transition-colors hover:bg-canvas md:hidden"
          >
            <span className="sr-only">Menu</span>
            <span className="relative block h-2.5 w-2.5">
              <span className={cn("absolute left-0 h-[1.5px] w-2.5 rounded-full bg-ink transition duration-200", menuOpen ? "top-[4px] rotate-45" : "top-0")} />
              <span className={cn("absolute left-0 top-[4px] h-[1.5px] w-2.5 rounded-full bg-ink transition duration-200", menuOpen ? "opacity-0" : "opacity-100")} />
              <span className={cn("absolute left-0 h-[1.5px] w-2.5 rounded-full bg-ink transition duration-200", menuOpen ? "top-[4px] -rotate-45" : "top-[8px]")} />
            </span>
          </button>
        </div>

        {menuOpen ? (
          <div className="border-t border-line bg-white px-4 py-2.5 md:hidden">
            <nav className="mx-auto flex max-w-5xl flex-col">
              <Link href={sitePaths.home} onClick={closeMenu} className="flex min-h-10 items-center rounded-lg px-3 text-[13px] font-medium text-ink hover:bg-canvas">
                Home
              </Link>
              {headerNav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeMenu}
                  className="flex min-h-10 items-center rounded-lg px-3 text-[13px] font-medium text-ink hover:bg-canvas"
                >
                  {item.label}
                </Link>
              ))}
              <Link href={sitePaths.support} onClick={closeMenu} className="flex min-h-10 items-center rounded-lg px-3 text-[13px] font-medium text-ink hover:bg-canvas">
                Support
              </Link>

              {isLoggedIn ? (
                <div className="mt-2 border-t border-line/80 pt-2">
                  <Link href={sitePaths.me} onClick={closeMenu} className="flex min-h-10 items-center rounded-lg px-3 text-[13px] font-medium text-ink hover:bg-canvas">
                    My tickets
                  </Link>
                  {showClubOs ? (
                    <Link href={sitePaths.dashboard} onClick={closeMenu} className="flex min-h-10 items-center rounded-lg px-3 text-[13px] font-medium text-ink hover:bg-canvas">
                      Club dashboard
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex min-h-10 w-full items-center rounded-lg px-3 text-left text-[13px] font-medium text-danger hover:bg-red-50"
                  >
                    Log out
                  </button>
                </div>
              ) : (
                <div className="mt-2.5 grid gap-2 border-t border-line/80 pt-3">
                  <Link
                    href={sitePaths.loginStudent}
                    onClick={closeMenu}
                    className="btn-secondary btn-primary-sm w-full"
                  >
                    Student sign in
                  </Link>
                  <Link href={sitePaths.loginClub} onClick={closeMenu} className="btn-primary btn-primary-sm w-full">
                    Club login
                  </Link>
                </div>
              )}
            </nav>
          </div>
        ) : null}
      </header>

      <div
        className={
          showStudentNav
            ? "student-main"
            : stickyCta
              ? stickyCtaHideFrom === "md"
                ? "cta-main cta-main-md"
                : stickyCtaHideFrom === "never"
                  ? "cta-main cta-main-always"
                  : "cta-main"
              : "public-main"
        }
      >
        {children}
      </div>

      {stickyCta && !showStudentNav ? (
        <div
          className={cn(
            "sticky-cta fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pt-3 backdrop-blur",
            stickyCtaHideFrom === "md" ? "md:hidden" : stickyCtaHideFrom === "lg" ? "lg:hidden" : null,
          )}
        >
          {stickyCta}
        </div>
      ) : null}

      {!showStudentNav && !stickyCta ? (
        <footer className="border-t border-line bg-white px-4 py-4 sm:px-5">
          <LegalLinksStrip />
        </footer>
      ) : null}

      {showStudentNav ? (
        <Suspense>
          <StudentBottomNav />
        </Suspense>
      ) : null}
    </div>
  );
}

function StudentBottomNav() {
  const params = useSearchParams();
  const tab = meTab(params.get("tab"));

  return (
    <nav className="app-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 backdrop-blur lg:hidden">
      <div className="grid grid-cols-4">
        {[
          { href: `${sitePaths.me}?tab=events`, id: "events", label: "Tickets", icon: IconTickets },
          { href: `${sitePaths.me}?tab=clubs`, id: "clubs", label: "Clubs", icon: IconClubs },
          { href: `${sitePaths.me}?tab=certificates`, id: "certificates", label: "Certs", icon: IconCertificates },
          { href: `${sitePaths.me}?tab=profile`, id: "profile", label: "Profile", icon: IconProfile },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex flex-col items-center justify-center gap-1 px-1 text-xs font-bold leading-none transition-colors",
                active ? "text-primary" : "text-muted",
              )}
              style={{ minHeight: "var(--bottom-nav-h)" }}
            >
              {active ? <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-primary" /> : null}
              <Icon size={20} />
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
