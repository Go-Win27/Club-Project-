"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { IconCertificates, IconEvents, IconMembers } from "@/components/icons";
import { Reveal } from "./motion";
import { CtaArrow } from "@/components/CtaArrow";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { sitePaths } from "@/lib/site";

const SolutionShowcase = dynamic(() => import("./SolutionShowcase"), {
  ssr: true,
  loading: () => <div className="min-h-[48vh] bg-canvas/40" aria-hidden />,
});

const TrustShowcase = dynamic(() => import("./TrustShowcase"), {
  ssr: true,
  loading: () => <div className="min-h-[56vh] bg-[#f7f8fd]" aria-hidden />,
});

const ClubCommunitiesMarquee = dynamic(() => import("./ClubCommunitiesMarquee"), {
  ssr: true,
  loading: () => <div className="min-h-[8rem] bg-[#f7f8fd]" aria-hidden />,
});

const ClosingJourney = dynamic(
  () => import("./ClosingJourney").then((m) => m.ClosingJourney),
  {
    ssr: true,
    loading: () => <div className="min-h-[36vh] bg-white" aria-hidden />,
  },
);

const problemNodes = [
  {
    step: "01",
    title: "Tool switching",
    stat: "5+ apps",
    detail: "per event — Forms, Sheets, WhatsApp, Drive, Email",
    chips: ["Forms", "WhatsApp", "Excel"],
    tone: "bg-primary-soft text-primary",
    accent: "#3d4fb2",
    glow: "rgba(61,79,178,0.12)",
    bar: "from-primary/80 via-primary/40 to-transparent",
  },
  {
    step: "02",
    title: "Context missing",
    stat: "No single source",
    detail: "of truth for registrations, attendance, or certificates",
    chips: ["Registered?", "Attendance?", "Certificates?"],
    tone: "bg-[#fff1f8] text-[#c2418b]",
    accent: "#c2418b",
    glow: "rgba(194,65,139,0.12)",
    bar: "from-[#c2418b]/80 via-[#c2418b]/35 to-transparent",
  },
  {
    step: "03",
    title: "Manual stitching",
    stat: "Hours lost",
    detail: "chasing permission letters, reminders, and proof",
    chips: ["Letters?", "Accurate?", "Who helps?"],
    tone: "bg-[#fff7e8] text-[#b06a00]",
    accent: "#b06a00",
    glow: "rgba(176,106,0,0.12)",
    bar: "from-[#f79009]/80 via-[#f79009]/35 to-transparent",
  },
];

function ProblemChip({
  children,
  delay = 0,
  accent,
}: {
  children: React.ReactNode;
  delay?: number;
  accent: string;
}) {
  const reduce = useReducedMotion();

  return (
    <motion.span
      className="inline-flex items-center gap-1.5 rounded-full border border-line/80 bg-white/90 px-2.5 py-1 text-[10px] font-bold text-ink/85 shadow-[var(--shadow-sm)] sm:px-3 sm:py-1.5 sm:text-[11px]"
      initial={reduce ? false : { opacity: 0, y: 8, scale: 0.94 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.5 }}
      transition={{ duration: 0.35, delay: 0.18 + delay, ease: [0.22, 1, 0.36, 1] }}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: accent }} />
      {children}
    </motion.span>
  );
}

function ProblemConnector({ horizontal, id }: { horizontal?: boolean; id: string }) {
  const reduce = useReducedMotion();

  if (horizontal) {
    return (
      <div
        aria-hidden
        className="pointer-events-none absolute left-[calc(100%+2px)] top-[4.75rem] z-10 hidden h-8 w-[calc(1.25rem-4px)] items-center md:flex lg:w-[calc(1.5rem-4px)]"
      >
        <svg className="h-full w-full overflow-visible" viewBox="0 0 40 32" fill="none">
          <motion.path
            d="M2 16 H34"
            stroke={`url(#${id})`}
            strokeWidth="2"
            strokeLinecap="round"
            initial={reduce ? undefined : { pathLength: 0, opacity: 0.35 }}
            whileInView={reduce ? undefined : { pathLength: 1, opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          />
          <motion.path
            d="M28 10 L36 16 L28 22"
            stroke="#3D4FB2"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reduce ? undefined : { opacity: 0 }}
            whileInView={{ opacity: 0.7 }}
            viewport={{ once: true }}
            transition={{ delay: 0.45, duration: 0.3 }}
          />
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="40" y2="0">
              <stop stopColor="#3D4FB2" stopOpacity="0.55" />
              <stop offset="1" stopColor="#3D4FB2" stopOpacity="0.15" />
            </linearGradient>
          </defs>
        </svg>
      </div>
    );
  }

  return (
    <div className="relative mx-auto flex h-8 w-8 items-center justify-center md:hidden" aria-hidden>
      <motion.span
        className="absolute h-full w-px origin-top bg-gradient-to-b from-primary/45 to-primary/10"
        initial={reduce ? false : { scaleY: 0 }}
        whileInView={{ scaleY: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      />
      <motion.span
        className="relative z-[1] flex h-5 w-5 items-center justify-center rounded-full border border-primary/20 bg-white text-primary shadow-[var(--shadow-sm)]"
        initial={reduce ? false : { scale: 0.6, opacity: 0 }}
        whileInView={{ scale: 1, opacity: 1 }}
        viewport={{ once: true }}
        transition={{ delay: 0.15, type: "spring", stiffness: 320, damping: 18 }}
      >
        <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" aria-hidden>
          <path d="M8 3v9M8 12l-3-3M8 12l3-3" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </motion.span>
    </div>
  );
}

function ProblemSprawl() {
  const reduce = useReducedMotion();

  return (
    <div className="relative mx-auto mt-8 max-w-5xl sm:mt-12 md:mt-14">
      <div className="pointer-events-none absolute inset-x-8 top-1/2 hidden h-32 -translate-y-1/2 rounded-full bg-primary/[0.04] blur-3xl md:block" />

      <div className="relative grid gap-0 md:grid-cols-3 md:gap-5 lg:gap-6">
        {problemNodes.map((node, index) => (
          <motion.article
            key={node.title}
            className="relative flex flex-col"
            initial={reduce ? false : { opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, delay: index * 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            {index < problemNodes.length - 1 ? (
              <ProblemConnector horizontal id={`problem-conn-${index}`} />
            ) : null}

            <motion.div
              className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-[var(--shadow-sm)] transition-[box-shadow,transform] duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-md)]"
              whileHover={reduce ? undefined : { y: -4 }}
              transition={{ duration: 0.25 }}
            >
              <div className={`h-1 w-full bg-gradient-to-r ${node.bar}`} />
              <div
                className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full opacity-80 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
                style={{ background: node.glow }}
                aria-hidden
              />

              <div className="relative flex h-full flex-col p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <motion.span
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-xl text-[11px] font-extrabold ${node.tone}`}
                    initial={reduce ? false : { scale: 0.8, opacity: 0 }}
                    whileInView={{ scale: 1, opacity: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.15 + index * 0.1, type: "spring", stiffness: 300, damping: 16 }}
                  >
                    {node.step}
                  </motion.span>
                  <span
                    className={`relative inline-flex h-2.5 w-2.5 rounded-full ${reduce ? "" : "animate-soft-pulse"}`}
                    style={{ background: node.accent }}
                    aria-hidden
                  >
                    <span
                      className="absolute inset-0 rounded-full opacity-40"
                      style={{ background: node.accent, transform: "scale(1.8)" }}
                    />
                  </span>
                </div>

                <p className="mt-4 text-[13px] font-extrabold text-ink sm:text-sm">{node.title}</p>
                <p
                  className="mt-1.5 text-xl font-extrabold tracking-tight sm:mt-2 sm:text-2xl"
                  style={{ color: node.accent }}
                >
                  {node.stat}
                </p>
                <p className="mt-1.5 flex-1 text-[12px] leading-relaxed text-muted sm:mt-2 sm:text-sm">
                  {node.detail}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line/80 pt-3.5 sm:mt-5 sm:gap-2 sm:pt-4">
                  {node.chips.map((chip, chipIndex) => (
                    <ProblemChip
                      key={chip}
                      accent={node.accent}
                      delay={chipIndex * 0.07 + index * 0.05}
                    >
                      {chip}
                    </ProblemChip>
                  ))}
                </div>
              </div>
            </motion.div>

            {index < problemNodes.length - 1 ? (
              <ProblemConnector id={`problem-conn-m-${index}`} />
            ) : null}
          </motion.article>
        ))}
      </div>

      <motion.div
        className="mx-auto mt-7 flex max-w-md flex-col items-center gap-2 text-center sm:mt-9"
        initial={reduce ? false : { opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.4, delay: 0.25 }}
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/15 bg-primary-soft px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-primary sm:text-[11px]">
          <span className={`h-1.5 w-1.5 rounded-full bg-primary ${reduce ? "" : "animate-soft-pulse"}`} />
          The pattern
        </span>
        <p className="text-[13px] font-semibold text-ink sm:text-sm">
          Three symptoms. One missing system.
        </p>
      </motion.div>
    </div>
  );
}

function HeroAtmosphere() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {/* Static soft blobs — never animate blur layers (major jank source) */}
      <div className="absolute -left-24 top-16 h-56 w-56 rounded-full bg-primary/15 blur-3xl sm:h-72 sm:w-72" />
      <div className="absolute -right-20 top-28 h-52 w-52 rounded-full bg-accent/15 blur-3xl sm:h-64 sm:w-64" />
      <div className="absolute bottom-10 left-1/2 h-40 w-[28rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
      <span className="absolute left-[12%] top-[22%] h-1.5 w-1.5 rounded-full bg-primary/30" />
      <span className="absolute right-[14%] top-[30%] h-1.5 w-1.5 rounded-full bg-primary/25" />
      <span className="absolute left-[18%] bottom-[28%] h-1.5 w-1.5 rounded-full bg-accent/30" />
      <span className="absolute right-[20%] bottom-[24%] h-1.5 w-1.5 rounded-full bg-primary/20" />
    </div>
  );
}

function HeroCommunityScene({ reduce }: { reduce: boolean | null }) {
  const nodes = [
    { icon: IconMembers, label: "Clubs", tone: "bg-primary-soft text-primary", float: "animate-float" },
    { icon: IconEvents, label: "Events", tone: "bg-[#fff1f8] text-[#c2418b]", float: "animate-float-slow" },
    { icon: IconCertificates, label: "Proof", tone: "bg-[#eefbf5] text-[#0f8a55]", float: "animate-float-slower" },
  ];

  return (
    <motion.div
      className="relative mx-auto mt-8 w-full max-w-xl sm:mt-12"
      initial={reduce ? false : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="relative flex items-start justify-center gap-1 sm:gap-2">
        {nodes.map((node, i) => {
          const Icon = node.icon;
          return (
            <div key={node.label} className="flex items-start">
              <div className="flex w-[4.75rem] flex-col items-center sm:w-[5.5rem]">
                <div
                  className={`relative z-[1] flex h-11 w-11 items-center justify-center rounded-2xl border border-white shadow-[var(--shadow-md)] sm:h-14 sm:w-14 ${node.tone} ${reduce ? "" : node.float}`}
                  style={reduce ? undefined : { animationDelay: `${i * 0.2}s` }}
                >
                  <Icon size={18} className="sm:h-5 sm:w-5" />
                </div>
                <p className="mt-2 text-[11px] font-bold text-ink/80 sm:text-xs">{node.label}</p>
              </div>

              {i < nodes.length - 1 ? (
                <div className="mt-5 flex w-10 items-center sm:mt-6 sm:w-16">
                  <svg
                    className="h-4 w-full overflow-visible"
                    viewBox="0 0 80 16"
                    fill="none"
                    aria-hidden
                  >
                    <defs>
                      <linearGradient id={`heroArrowGrad-${i}`} x1="0" y1="0" x2="80" y2="0">
                        <stop stopColor="#3D4FB2" stopOpacity="0.35" />
                        <stop offset="1" stopColor={i === 0 ? "#C2418B" : "#12B76A"} stopOpacity="0.7" />
                      </linearGradient>
                      <marker
                        id={`heroArrowHead-${i}`}
                        markerWidth="8"
                        markerHeight="8"
                        refX="6"
                        refY="4"
                        orient="auto"
                        markerUnits="strokeWidth"
                      >
                        <path d="M0 0 L8 4 L0 8 Z" fill={i === 0 ? "#C2418B" : "#12B76A"} fillOpacity="0.75" />
                      </marker>
                    </defs>
                    <motion.path
                      d={i === 0 ? "M2 8 C 22 2, 42 14, 68 8" : "M2 8 C 22 14, 42 2, 68 8"}
                      stroke={`url(#heroArrowGrad-${i})`}
                      strokeWidth="2"
                      strokeLinecap="round"
                      markerEnd={`url(#heroArrowHead-${i})`}
                      initial={reduce ? undefined : { pathLength: 0, opacity: 0.4 }}
                      animate={reduce ? undefined : { pathLength: 1, opacity: 1 }}
                      transition={{ duration: 0.7, delay: 0.45 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </svg>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <motion.div
        className="mx-auto mt-4 flex max-w-md items-center justify-between gap-2 rounded-2xl border border-line/80 bg-white/90 px-3 py-2.5 shadow-[var(--shadow-sm)] sm:mt-5 sm:px-4 sm:py-3"
        initial={reduce ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.55 }}
      >
        <div className="flex -space-x-2">
          {["#3d4fb2", "#6b7de8", "#ff66c4", "#12b76a"].map((color, i) => (
            <span
              key={color}
              className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-white text-[8px] font-extrabold text-white sm:h-7 sm:w-7 sm:text-[9px]"
              style={{ background: color }}
            >
              {["A", "R", "M", "S"][i]}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1 text-left">
          <p className="truncate text-[11px] font-extrabold text-ink sm:text-xs">Campus community waking up</p>
          <p className="truncate text-[10px] text-muted sm:text-[11px]">Clubs hosting · students joining</p>
        </div>
        <span
          className={`shrink-0 rounded-full bg-[#e8f8ef] px-2 py-0.5 text-[9px] font-bold text-[#0f8a55] sm:text-[10px] ${reduce ? "" : "animate-live-breathe"}`}
        >
          Live
        </span>
      </motion.div>
    </motion.div>
  );
}

export default function LandingPage() {
  const reduce = useReducedMotion();

  return (
    <main className="overflow-x-hidden bg-white text-ink">
      <SiteHeader />

      {/* Hero — centered brand + living community graphic */}
      <section className="relative overflow-hidden bg-[radial-gradient(ellipse_at_top_right,rgba(61,79,178,0.14),transparent_42%),radial-gradient(ellipse_at_bottom_left,rgba(255,102,196,0.08),transparent_40%),linear-gradient(180deg,#ffffff_0%,#f7f8fd_100%)]">
        <HeroAtmosphere />

        <div className="relative mx-auto flex min-h-[min(100svh-3.5rem,40rem)] w-full max-w-4xl flex-col items-center justify-center px-4 py-12 text-center sm:min-h-[calc(100vh-4.25rem)] sm:px-6 sm:py-16">
          <div className="w-full">
            <motion.p
              className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-line bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-primary shadow-sm sm:mb-5 sm:gap-2 sm:px-3 sm:text-xs"
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
              Free forever for clubs &amp; students
            </motion.p>

            <motion.h1
              className="text-[2.15rem] font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-6xl sm:leading-[1.05] lg:text-[4.5rem]"
              initial={reduce ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            >
              SkillCrunch{" "}
              <span className="bg-[linear-gradient(110deg,#3d4fb2_15%,#6b7de8_55%,#ff66c4_95%)] bg-clip-text text-transparent">
                Campus
              </span>
            </motion.h1>

            <motion.p
              className="mx-auto mt-3 max-w-xl text-[0.95rem] font-medium leading-relaxed text-muted sm:mt-5 sm:max-w-2xl sm:text-xl"
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            >
              The neatest way for college clubs to host events, register students, and run campus community — from one dashboard.
            </motion.p>

            <motion.div
              className="mt-5 flex w-full flex-col items-stretch justify-center gap-2.5 sm:mt-8 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3"
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
            >
              <Link href={sitePaths.partnership} className="btn-primary btn-primary-lg sm:min-w-[220px]">
                Start your club
                <CtaArrow className="h-4 w-4" />
              </Link>
              <Link href={sitePaths.login} className="btn-secondary btn-primary-lg sm:min-w-[160px]">
                Log in
              </Link>
            </motion.div>

            <motion.p
              className="mt-3 text-[11px] text-muted sm:mt-4 sm:text-sm"
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.35, delay: 0.22 }}
            >
              Clubs: invite-only. Reach out to start yours — students sign in for tickets after registering.
            </motion.p>

            <HeroCommunityScene reduce={reduce} />
          </div>
        </div>
      </section>

      <div className="cv-auto">
        <ClubCommunitiesMarquee />
      </div>

      {/* Problem — ClickUp-style narrative */}
      <section id="problem" className="cv-auto scroll-mt-20 border-t border-line bg-[linear-gradient(180deg,#ffffff_0%,#f7f8fd_55%,#ffffff_100%)] px-4 py-12 sm:scroll-mt-24 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-6xl">
          <Reveal className="mx-auto max-w-3xl text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary sm:text-xs">
              The problem
            </p>
            <h2 className="mt-2.5 text-[1.35rem] font-extrabold tracking-[-0.03em] text-ink sm:mt-4 sm:text-4xl sm:leading-[1.15] lg:text-[2.75rem]">
              Most club work is lost in chaos.
              <span className="mt-1.5 block bg-[linear-gradient(110deg,#3d4fb2_10%,#6b7de8_55%,#ff66c4)] bg-clip-text text-transparent sm:mt-3">
                Events fall apart without a system.
              </span>
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-[13px] font-medium leading-relaxed text-muted sm:mt-5 sm:text-base">
              Forms, chats, sheets, and emails never live in one place — so context disappears before the event even starts.
            </p>
          </Reveal>
          <ProblemSprawl />
        </div>
      </section>

      <div className="cv-auto">
        <SolutionShowcase />
      </div>

      <div className="cv-auto">
        <TrustShowcase />
      </div>

      <div className="cv-auto">
        <ClosingJourney />
      </div>

      <SiteFooter />
    </main>
  );
}
