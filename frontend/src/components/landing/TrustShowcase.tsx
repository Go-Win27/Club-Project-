"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  IconAttendance,
  IconCertificates,
  IconCheck,
  IconClubs,
  IconEvents,
  IconMembers,
  IconTickets,
} from "@/components/icons";
import { CtaArrow } from "@/components/CtaArrow";
import { Reveal } from "./motion";
import { sitePaths } from "@/lib/site";

const stats = [
  { value: "40+", label: "Clubs onboarded", hint: "Across campuses", icon: IconClubs },
  { value: "2.4k+", label: "Student members", hint: "In active communities", icon: IconMembers },
  { value: "180+", label: "Events hosted", hint: "From workshops to fests", icon: IconEvents },
  { value: "6k+", label: "Certificates issued", hint: "Attendance-verified proof", icon: IconCertificates },
];

const proofs = [
  {
    title: "Public club pages",
    body: "A live showcase for your community — events, team, and photos in one link.",
    icon: IconClubs,
    visual: "club" as const,
  },
  {
    title: "Verified tickets",
    body: "Students register once and carry a ticket they can open anytime.",
    icon: IconTickets,
    visual: "ticket" as const,
  },
  {
    title: "Attendance proof",
    body: "Check-in that feeds certificates — no spreadsheet reconciliation.",
    icon: IconAttendance,
    visual: "attendance" as const,
  },
  {
    title: "Shareable certificates",
    body: "Issued with your branding, ready for LinkedIn and campus portfolios.",
    icon: IconCertificates,
    visual: "cert" as const,
  },
];

function StatBlock({
  value,
  label,
  hint,
  icon: Icon,
  index,
}: (typeof stats)[number] & { index: number }) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      className="relative flex flex-col gap-1 border-line px-3 py-4 sm:px-4 sm:py-5 md:px-5"
      initial={reduce ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ duration: 0.45, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="mb-2 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary sm:h-9 sm:w-9">
        <Icon size={15} />
      </div>
      <p className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl md:text-[2rem]">
        {value}
      </p>
      <p className="text-[12px] font-bold text-ink sm:text-sm">{label}</p>
      <p className="text-[11px] text-muted sm:text-xs">{hint}</p>
    </motion.div>
  );
}

function ProofVisual({ type }: { type: (typeof proofs)[number]["visual"] }) {
  if (type === "club") {
    return (
      <div className="rounded-xl border border-line bg-white p-3 shadow-[var(--shadow-sm)]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-[11px] font-extrabold text-white">
            RC
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold text-ink">Robotics Club</p>
            <p className="text-[10px] text-muted">campus.skillcrunch.com/club/…</p>
          </div>
        </div>
        <div className="mt-3 flex gap-1.5">
          {["Events", "Team", "Photos"].map((tab) => (
            <span
              key={tab}
              className="rounded-md bg-canvas px-2 py-0.5 text-[9px] font-bold text-muted"
            >
              {tab}
            </span>
          ))}
        </div>
      </div>
    );
  }

  if (type === "ticket") {
    return (
      <div className="rounded-xl border border-line bg-white p-3 shadow-[var(--shadow-sm)]">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">Ticket</p>
          <span className="rounded-md bg-[#e8f8ef] px-1.5 py-0.5 text-[9px] font-bold text-[#0f8a55]">
            Confirmed
          </span>
        </div>
        <p className="mt-2 text-xs font-extrabold text-ink">HackNight 2026</p>
        <p className="mt-0.5 text-[10px] text-muted">Asha Patel · Seat B12</p>
        <div className="mt-3 h-8 rounded-lg bg-[repeating-linear-gradient(90deg,#1a1d2e_0_2px,transparent_2px_6px)] opacity-80" />
      </div>
    );
  }

  if (type === "attendance") {
    return (
      <div className="rounded-xl border border-line bg-white p-3 shadow-[var(--shadow-sm)]">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">Check-in</p>
        <div className="mt-2 space-y-1.5">
          {["Riya S.", "Dev K.", "Meera P."].map((name, i) => (
            <div key={name} className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-ink">{name}</span>
              <span className="inline-flex items-center gap-1 font-bold text-[#0f8a55]">
                <IconCheck size={11} />
                {i === 2 ? "Just now" : "Present"}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#f0d9a8] bg-white p-3 text-center shadow-[var(--shadow-sm)]">
      <div className="mx-auto mb-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#fff1d6] text-[#b06a00]">
        <IconCertificates size={14} />
      </div>
      <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted">Certificate</p>
      <p className="mt-1 text-xs font-extrabold text-ink">Participation</p>
      <p className="mt-0.5 text-[10px] text-muted">Verify · Share</p>
    </div>
  );
}

export default function TrustShowcase() {
  const reduce = useReducedMotion();

  return (
    <section
      id="community"
      className="relative scroll-mt-20 overflow-hidden border-t border-line bg-[linear-gradient(180deg,#f7f8fd_0%,#ffffff_38%,#ffffff_100%)] px-4 py-12 sm:scroll-mt-24 sm:px-6 sm:py-20 lg:py-24"
    >
      <div className="pointer-events-none absolute -left-20 top-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-16 bottom-32 h-56 w-56 rounded-full bg-accent/10 blur-3xl" />

      <div className="relative mx-auto max-w-6xl">
        <Reveal className="mx-auto max-w-3xl text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary sm:text-xs">
            Community &amp; proof
          </p>
          <h2 className="mt-2.5 text-[1.35rem] font-extrabold tracking-[-0.03em] text-ink sm:mt-4 sm:text-4xl sm:leading-[1.15] lg:text-[2.75rem]">
            Clubs already running campus.
            <span className="mt-1.5 block bg-[linear-gradient(110deg,#3d4fb2_10%,#6b7de8_55%,#ff66c4)] bg-clip-text text-transparent sm:mt-3">
              Real communities. Real proof.
            </span>
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-[13px] font-medium leading-relaxed text-muted sm:mt-5 sm:text-base">
            Counts and creatives that make SkillCrunch Campus feel trustworthy — from public
            profiles to attendance-backed certificates.
          </p>
        </Reveal>

        {/* Stats */}
        <div className="mt-8 overflow-hidden rounded-2xl border border-line bg-white shadow-[var(--shadow-sm)] sm:mt-12">
          <div className="grid grid-cols-2 divide-x divide-y divide-line md:grid-cols-4 md:divide-y-0">
            {stats.map((stat, index) => (
              <StatBlock key={stat.label} {...stat} index={index} />
            ))}
          </div>
        </div>

        {/* PR creatives / proof */}
        <div className="mt-12 sm:mt-16 lg:mt-20">
          <Reveal className="mx-auto max-w-2xl text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary sm:text-xs">
              PR creatives &amp; proof
            </p>
            <h3 className="mt-2 text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              Assets that build trust on campus
            </h3>
            <p className="mx-auto mt-1.5 max-w-lg text-[13px] leading-relaxed text-muted sm:text-sm">
              Public pages, tickets, check-ins, and certificates — the creatives clubs share with
              students, faculty, and partners.
            </p>
          </Reveal>

          <div className="mt-6 grid gap-3 sm:mt-8 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4 lg:gap-5">
            {proofs.map((proof, index) => {
              const Icon = proof.icon;
              return (
                <motion.div
                  key={proof.title}
                  className="flex flex-col rounded-2xl border border-line bg-[radial-gradient(circle_at_20%_0%,rgba(61,79,178,0.06),transparent_55%),#ffffff] p-4 sm:p-5"
                  initial={reduce ? false : { opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.45, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="mb-3 inline-flex items-center gap-1.5 self-start rounded-full border border-primary/15 bg-primary-soft px-2.5 py-1 text-[10px] font-bold text-primary">
                    <Icon size={12} />
                    {proof.title}
                  </div>
                  <div className="min-h-[7.5rem] flex-1">
                    <ProofVisual type={proof.visual} />
                  </div>
                  <p className="mt-3 text-[12px] leading-relaxed text-muted sm:text-[13px]">
                    {proof.body}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Trust strip */}
        <Reveal delay={0.08}>
          <div className="mt-10 flex flex-col items-center gap-4 rounded-2xl border border-line bg-white px-4 py-5 text-center shadow-[var(--shadow-sm)] sm:mt-14 sm:flex-row sm:justify-between sm:gap-6 sm:px-6 sm:py-6 sm:text-left">
            <div className="max-w-lg">
              <p className="text-[14px] font-extrabold tracking-tight text-ink sm:text-base">
                Built for invite-only campus clubs — free forever for clubs &amp; students.
              </p>
              <p className="mt-1 text-[12px] text-muted sm:text-sm">
                No credit card. Workspace ready after your invite. Proof your community can share.
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <Link href={sitePaths.partnership} className="btn-primary sm:min-w-[180px]">
                Start your club
                <CtaArrow className="h-4 w-4" />
              </Link>
              <Link
                href="/#get-started"
                className="inline-flex min-h-10 items-center justify-center rounded-full px-4 text-sm font-semibold text-primary hover:bg-primary-soft"
              >
                See how it works
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
