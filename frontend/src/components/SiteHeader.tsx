"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { CtaArrow } from "@/components/CtaArrow";
import { headerNav } from "@/lib/nav";
import { sitePaths } from "@/lib/site";
import { useAuthStore } from "@/store/auth";
import { useIsClient } from "@/lib/use-is-client";

function sectionIdFromHref(href: string) {
  const hash = href.includes("#") ? href.split("#")[1] : "";
  return hash || null;
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const mounted = useIsClient();
  const pathname = usePathname();
  const router = useRouter();
  const token = useAuthStore((s) => s.token);
  const club = useAuthStore((s) => s.club);
  const appHref = club ? sitePaths.dashboard : sitePaths.me;

  function goToSection(href: string) {
    setOpen(false);
    const id = sectionIdFromHref(href);
    if (!id) return;

    const scrollToTarget = () => {
      const el = document.getElementById(id);
      if (!el) return false;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      window.history.replaceState(null, "", `/#${id}`);
      return true;
    };

    if (pathname === "/" || pathname === "") {
      // Close menu first, then scroll — same-page hash links often no-op in Next.js.
      requestAnimationFrame(() => {
        if (scrollToTarget()) return;
        // Dynamic section may still be mounting
        window.setTimeout(scrollToTarget, 80);
      });
      return;
    }

    router.push(href);
  }

  return (
    <header className="app-safe-top sticky top-0 z-50 border-b border-line/70 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:h-[4.5rem] sm:gap-4 sm:px-6">
        <BrandMark />

        <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-0.5 md:flex lg:gap-1">
          {headerNav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => {
                e.preventDefault();
                goToSection(item.href);
              }}
              className="rounded-lg px-2.5 py-2 text-[13px] font-semibold text-ink/70 transition hover:bg-canvas hover:text-ink lg:px-3.5 lg:text-sm"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {mounted && token ? (
            <Link href={appHref} className="btn-primary">
              Open app
              <CtaArrow />
            </Link>
          ) : (
            <>
              <Link
                href={sitePaths.login}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-ink/70 hover:bg-canvas hover:text-ink"
              >
                Log in
              </Link>
              <Link href={sitePaths.partnership} className="btn-primary">
                Start your club
                <CtaArrow />
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="tap-target inline-flex items-center justify-center rounded-lg border border-line bg-white text-ink md:hidden"
        >
          <span className="sr-only">Menu</span>
          <span className="relative block h-3.5 w-4">
            <span className={`absolute left-0 h-0.5 w-4 rounded-full bg-ink transition ${open ? "top-1.5 rotate-45" : "top-0"}`} />
            <span className={`absolute left-0 top-1.5 h-0.5 w-4 rounded-full bg-ink transition ${open ? "opacity-0" : "opacity-100"}`} />
            <span className={`absolute left-0 h-0.5 w-4 rounded-full bg-ink transition ${open ? "top-1.5 -rotate-45" : "top-3"}`} />
          </span>
        </button>
      </div>

      {open ? (
        <div className="border-t border-line bg-white px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-0.5">
            {headerNav.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  goToSection(item.href);
                }}
                className="flex min-h-12 items-center rounded-xl px-3 text-sm font-semibold text-ink hover:bg-canvas"
              >
                {item.label}
              </a>
            ))}
            {mounted && token ? (
              <Link href={appHref} onClick={() => setOpen(false)} className="btn-primary mt-2 w-full">
                Open app
                <CtaArrow />
              </Link>
            ) : (
              <>
                <Link
                  href={sitePaths.login}
                  onClick={() => setOpen(false)}
                  className="mt-2 flex min-h-12 items-center justify-center rounded-xl border border-line bg-white text-sm font-semibold text-ink"
                >
                  Log in
                </Link>
                <Link href={sitePaths.partnership} onClick={() => setOpen(false)} className="btn-primary mt-2 w-full">
                  Start your club
                  <CtaArrow />
                </Link>
              </>
            )}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
