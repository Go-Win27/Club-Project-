"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { SITE_DOMAIN, sitePaths } from "@/lib/site";
import { cn } from "@/lib/cn";

export type AuthAudience = "welcome" | "student" | "club" | "onboard" | "join" | "account";

export type AuthStep = {
  id: string;
  label: string;
  state: "done" | "current" | "todo";
};

const panelCopy: Record<AuthAudience, { eyebrow: string; title: string; body: string }> = {
  welcome: {
    eyebrow: "SkillCrunch Campus",
    title: "Campus events & clubs,\nall in one place.",
    body: "Students keep tickets and memberships. Club leaders run events from Club OS. Choose the door that matches you.",
  },
  student: {
    eyebrow: "Student sign in",
    title: "Your tickets,\nin one place.",
    body: "QR passes, event registrations, and club memberships — without mixing in the Club OS dashboard.",
  },
  club: {
    eyebrow: "Club OS",
    title: "Run your club\nfrom one dashboard.",
    body: "Events, registrations, emails, and certificates — for owners, admins, and staff with Club OS access.",
  },
  onboard: {
    eyebrow: "Start your club",
    title: "Open your club workspace.",
    body: "Invite-only. Create the owner account, name your club, and land in Club OS.",
  },
  join: {
    eyebrow: "Club invite",
    title: "Join a campus club.",
    body: "Accept an invite to add a membership. Club OS access is only included when the invite grants it.",
  },
  account: {
    eyebrow: "Your account",
    title: "Campus events & clubs,\nall in one place.",
    body: "Set a password once, then use the same campus login. Role access is assigned per club.",
  },
};

export function AuthShell({
  children,
  audience = "account",
  title,
  body,
  steps,
  headerAction,
}: {
  children: ReactNode;
  audience?: AuthAudience;
  title?: string;
  body?: string;
  steps?: AuthStep[];
  headerAction?: ReactNode;
}) {
  const copy = panelCopy[audience];
  const headline = title ?? copy.title;
  const description = body ?? copy.body;

  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-[linear-gradient(145deg,#2a378a_0%,#3d4fb2_48%,#5b6fd4_100%)] p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-16 top-20 h-64 w-64 rounded-full bg-accent/30 blur-3xl" />
        <div className="pointer-events-none absolute -left-10 bottom-10 h-52 w-52 rounded-full bg-white/10 blur-3xl" />

        <div className="relative z-10">
          <BrandMark light />
        </div>

        <div className="relative z-10 max-w-lg">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/60">{copy.eyebrow}</p>
          <h2 className="mt-3 text-[2.15rem] font-extrabold leading-[1.2] tracking-tight xl:text-4xl">
            {headline.split("\n").map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-white/80">{description}</p>

          {steps?.length ? (
            <ol className="mt-10 space-y-2">
              {steps.map((item, index) => (
                <li
                  key={item.id}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors",
                    item.state === "current" ? "bg-white/15" : "bg-transparent",
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-extrabold",
                      item.state === "done"
                        ? "bg-white text-primary"
                        : item.state === "current"
                          ? "bg-white/90 text-primary"
                          : "bg-white/15 text-white/70",
                    )}
                  >
                    {item.state === "done" ? "✓" : index + 1}
                  </span>
                  <span className={cn("text-sm font-semibold", item.state === "todo" ? "text-white/70" : "text-white")}>
                    {item.label}
                  </span>
                </li>
              ))}
            </ol>
          ) : null}
        </div>

        <p className="relative z-10 text-sm text-white/60">{SITE_DOMAIN}</p>
      </section>

      <section className="flex items-center justify-center bg-canvas px-5 py-10 sm:px-6 sm:py-12">
        <div className="w-full max-w-[440px]">
          <div className="mb-8 flex items-center justify-between gap-3">
            <div className="lg:hidden">
              <BrandMark />
            </div>
            {headerAction ? <div className="ml-auto text-sm font-semibold text-muted">{headerAction}</div> : null}
          </div>

          {steps?.length ? (
            <div className="mb-6 flex gap-1.5 lg:hidden" aria-hidden>
              {steps.map((step) => (
                <span
                  key={step.id}
                  className={cn("h-1 flex-1 rounded-full", step.state === "todo" ? "bg-line" : "bg-primary")}
                />
              ))}
            </div>
          ) : null}

          {children}

          <p className="mt-8 border-t border-line pt-4 text-sm text-muted">
            <Link href={sitePaths.home} className="hover:text-primary hover:underline">
              Home
            </Link>
            {" · "}
            <Link href={sitePaths.privacy} className="hover:text-primary hover:underline">
              Privacy
            </Link>
            {" · "}
            <Link href={sitePaths.terms} className="hover:text-primary hover:underline">
              Terms
            </Link>
            {" · "}
            <Link href={sitePaths.cookies} className="hover:text-primary hover:underline">
              Cookies
            </Link>
            {" · "}
            <Link href={sitePaths.grievance} className="hover:text-primary hover:underline">
              Grievance
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
