"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { CtaArrow } from "@/components/CtaArrow";
import { Reveal, Stagger, StaggerItem } from "./motion";
import { siteLabels, onboardPath, sitePaths } from "@/lib/site";

const steps = [
  {
    step: "01",
    title: "Open your invite",
    body: "Use the invite link shared with your club — no approvals, no waiting.",
    visual: "invite",
  },
  {
    step: "02",
    title: "Set up your club",
    body: "Add your club name, college, and team. Ready in minutes.",
    visual: "setup",
  },
  {
    step: "03",
    title: "Run your events",
    body: "Publish, register students, remind, and share certificates in one place.",
    visual: "run",
  },
];

function StepVisual({ type }: { type: string }) {
  const reduce = useReducedMotion();

  if (type === "invite") {
    return (
      <div className="flex h-[88px] flex-col items-center justify-center gap-2.5 sm:h-[104px] sm:gap-3">
        <div className="w-full max-w-[200px] rounded-xl bg-white px-3.5 py-3 shadow-[var(--shadow-sm)] ring-1 ring-line">
          <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Invite link</p>
          <Link
            href={onboardPath()}
            className="mt-1 block truncate text-xs font-extrabold tracking-tight text-primary"
          >
            {siteLabels.invite}
          </Link>
        </div>
        <div className="flex">
          {["#3d4fb2", "#6b7de8", "#c5cae8"].map((color, i) => (
            <span
              key={color}
              className="h-5 w-5 rounded-full ring-2 ring-[#f5f6fb]"
              style={{ background: color, marginLeft: i ? -5 : 0 }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (type === "setup") {
    return (
      <div className="flex h-[88px] items-center justify-center sm:h-[104px]">
        <div className="flex w-full max-w-[200px] items-center gap-3 rounded-xl bg-white px-3.5 py-3 shadow-[var(--shadow-sm)] ring-1 ring-line">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-[11px] font-extrabold text-white">
            RC
          </div>
          <div className="min-w-0 flex-1">
            <div className="h-2 w-[72%] rounded-full bg-primary/20" />
            <div className="mt-1.5 h-1.5 w-[48%] rounded-full bg-canvas" />
            <div className="mt-2 flex gap-1">
              <span className="rounded-md bg-primary-soft px-1.5 py-0.5 text-[9px] font-bold text-primary">
                Owner
              </span>
              <span className="rounded-md bg-canvas px-1.5 py-0.5 text-[9px] font-bold text-muted">
                Team
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[88px] items-center justify-center sm:h-[104px]">
      <motion.div
        className="w-full max-w-[210px] rounded-xl bg-white px-3 py-2.5 shadow-[var(--shadow-sm)] ring-1 ring-line"
        initial={reduce ? false : { opacity: 0, y: 6 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.35 }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-extrabold text-ink">Robotics Workshop</p>
            <p className="mt-0.5 text-[9px] font-medium text-muted">Sat · 5 PM · Hall B</p>
          </div>
          <span className="shrink-0 rounded-md bg-[#e8f8ef] px-1.5 py-0.5 text-[9px] font-bold text-[#0f8a55]">
            Live
          </span>
        </div>
        <div className="mt-2.5 flex items-center justify-between text-[9px] font-semibold text-muted">
          <span>128 registered</span>
          <span className="text-primary">68%</span>
        </div>
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-canvas">
          <motion.div
            className="h-full rounded-full bg-primary"
            initial={{ width: reduce ? "68%" : "0%" }}
            whileInView={{ width: "68%" }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, delay: 0.1 }}
          />
        </div>
        <div className="mt-2 flex gap-1.5 text-[9px] font-semibold text-muted">
          <span className="text-primary">Link</span>
          <span className="text-line">·</span>
          <span>Remind</span>
          <span className="text-line">·</span>
          <span>Certs</span>
        </div>
      </motion.div>
    </div>
  );
}

export function ClosingJourney() {
  const reduce = useReducedMotion();

  return (
    <>
      {/* How it works */}
      <section id="get-started" className="scroll-mt-20 border-t border-line bg-[linear-gradient(180deg,#ffffff_0%,#f7f8fd_100%)] px-4 py-12 sm:scroll-mt-24 sm:px-6 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-6xl">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary sm:text-xs">
              Get started
            </p>
            <h2 className="mt-2.5 text-[1.35rem] font-extrabold tracking-[-0.03em] text-ink sm:mt-4 sm:text-4xl sm:leading-[1.15]">
              From invite to your first event
            </h2>
            <p className="mx-auto mt-2.5 max-w-md text-[13px] font-medium leading-relaxed text-muted sm:mt-3 sm:text-sm">
              Three steps — invite, set up, and start running campus events.
            </p>
          </Reveal>

          <div className="relative mt-7 sm:mt-10">
            <Stagger className="grid gap-3 sm:gap-4 md:grid-cols-3 md:gap-5">
              {steps.map((item, index) => (
                <StaggerItem key={item.step}>
                  <div className="relative h-full">
                    {index < steps.length - 1 ? (
                      <div
                        aria-hidden
                        className="pointer-events-none absolute left-[calc(100%+2px)] top-[52%] z-10 hidden w-[calc(1.25rem-4px)] items-center md:flex"
                      >
                        <span className="h-px w-full bg-line" />
                      </div>
                    ) : null}

                    <div className="flex h-full flex-col rounded-xl border border-line bg-white p-3.5 sm:rounded-2xl sm:p-5">
                      <p className="text-[10px] font-bold tracking-[0.14em] text-primary sm:text-[11px]">
                        {item.step}
                      </p>

                      <div className="mt-2.5 rounded-xl bg-[#f5f6fb] px-2.5 py-1.5 sm:mt-3 sm:px-3 sm:py-2">
                        <StepVisual type={item.visual} />
                      </div>

                      <h3 className="mt-3 text-[14px] font-extrabold tracking-tight text-ink sm:mt-4 sm:text-[15px]">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-[12px] leading-relaxed text-muted sm:mt-1.5 sm:text-sm">
                        {item.body}
                      </p>
                    </div>
                  </div>
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-4 pb-12 pt-1 sm:px-6 sm:pb-20 sm:pt-2">
        <Reveal>
          <div className="relative mx-auto max-w-5xl overflow-hidden rounded-2xl bg-[linear-gradient(145deg,#1a1d2e_0%,#2a378a_48%,#3d4fb2_100%)] px-5 py-6 text-white sm:rounded-2xl sm:px-8 sm:py-8">
            <div className="pointer-events-none absolute -left-12 top-0 h-40 w-40 rounded-full bg-accent/20 blur-3xl" />
            <div className="pointer-events-none absolute -right-8 bottom-0 h-32 w-32 rounded-full bg-white/10 blur-3xl" />

            <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_0.85fr] lg:gap-8">
              <div className="text-center sm:text-left">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/55">
                  Free for clubs &amp; students
                </p>
                <h2 className="mx-auto mt-2 max-w-[16rem] text-[1.2rem] font-extrabold leading-snug tracking-tight sm:mx-0 sm:mt-2 sm:max-w-none sm:text-[1.75rem]">
                  Ready to run your club the easy way?
                </h2>
                <p className="mx-auto mt-2.5 max-w-sm text-[12px] leading-relaxed text-white/70 sm:mx-0 sm:mt-2 sm:max-w-md sm:text-sm">
                  Reach out to open a club workspace — then host events, register students, and share certificates in one place.
                </p>

                <ul className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[11px] font-semibold text-white/75 sm:mt-4 sm:justify-start sm:gap-x-4">
                  {["No credit card", "Invite-only access", "Live in minutes"].map((item) => (
                    <li key={item} className="inline-flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#7dffb3]" />
                      {item}
                    </li>
                  ))}
                </ul>

                <div className="mt-5 flex flex-col items-stretch gap-2 sm:mt-5 sm:flex-row sm:items-center sm:gap-2.5">
                  <Link href={sitePaths.partnership} className="btn-on-dark">
                    Start your club
                    <CtaArrow />
                  </Link>
                  <Link
                    href={sitePaths.loginClub}
                    className="inline-flex min-h-9 items-center justify-center rounded-full px-5 text-sm font-semibold text-white/80 hover:text-white"
                  >
                    Already set up? Log in
                  </Link>
                </div>
              </div>

              <div className="relative hidden sm:block">
                <motion.div
                  className="rounded-xl border border-white/12 bg-white/10 p-4 backdrop-blur-sm"
                  initial={reduce ? false : { opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.45 }}
                >
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-white/55">
                    Have an invite?
                  </p>
                  <p className="mt-2 truncate text-sm font-extrabold tracking-tight text-white">
                    {siteLabels.invite}
                  </p>
                  <p className="mt-2 text-[11px] leading-relaxed text-white/60">
                    Use your invite at{" "}
                    <Link href={onboardPath()} className="font-semibold text-white underline-offset-2 hover:underline">
                      Start your club
                    </Link>
                    {" "}to open a workspace. Already running?{" "}
                    <Link href={sitePaths.loginClub} className="font-semibold text-white underline-offset-2 hover:underline">
                      Club OS sign in
                    </Link>
                    .
                  </p>

                  <ul className="mt-4 space-y-2">
                    {[
                      "Invite-only access for campus clubs",
                      "No credit card required",
                      "Workspace ready after signup",
                    ].map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-[12px] font-medium text-white/85"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#7dffb3]" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </motion.div>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
