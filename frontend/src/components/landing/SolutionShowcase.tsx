"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  IconCertificates,
  IconEmails,
  IconEvents,
  IconLetters,
} from "@/components/icons";
import { Reveal } from "./motion";
import { siteLabels } from "@/lib/site";

function ConvergenceGraphic() {
  const reduce = useReducedMotion();
  const tools = [
    { name: "Forms", color: "#4285F4" },
    { name: "WhatsApp", color: "#25D366" },
    { name: "Sheets", color: "#0F9D58" },
    { name: "Drive", color: "#FBBC04" },
    { name: "Gmail", color: "#EA4335" },
    { name: "Canva", color: "#00C4CC" },
  ];

  // Evenly spaced column centers in a 600-wide viewBox (symmetric around 300)
  const funnelStarts = [50, 150, 250, 350, 450, 550];

  return (
    <div className="relative mx-auto mt-10 w-full max-w-3xl overflow-hidden rounded-[22px] border border-line bg-[radial-gradient(ellipse_at_top,#eef0fb_0%,#ffffff_62%)] px-4 py-6 sm:rounded-[24px] sm:px-8 sm:py-9">
      <div className="pointer-events-none absolute left-1/2 top-[38%] h-24 w-48 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />

      <p className="text-center text-[10px] font-bold uppercase tracking-[0.16em] text-muted sm:text-[11px]">
        Before · tool sprawl
      </p>

      <div className="relative z-10 mx-auto mt-4 flex w-full max-w-2xl flex-col items-center sm:mt-5">
        <div className="grid w-full grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-2.5">
          {tools.map((tool, i) => (
            <motion.div
              key={tool.name}
              className="flex items-center justify-center"
              initial={reduce ? false : { opacity: 0, y: -10, scale: 0.96 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.55 }}
              transition={{ delay: 0.05 * i, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1.5 text-[11px] font-bold text-ink shadow-[var(--shadow-sm)] sm:gap-2 sm:px-3 sm:py-2 sm:text-xs">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full sm:h-2 sm:w-2"
                  style={{ backgroundColor: tool.color }}
                />
                <span className="truncate">{tool.name}</span>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Funnel lines only — arrow is in flow below so it never covers the After label */}
        <div className="relative mt-2 h-14 w-full sm:mt-3 sm:h-20">
          <svg
            className="absolute inset-0 hidden h-full w-full sm:block"
            viewBox="0 0 600 80"
            preserveAspectRatio="none"
            fill="none"
            aria-hidden
          >
            <defs>
              <linearGradient id="funnelStroke" x1="300" y1="0" x2="300" y2="80">
                <stop stopColor="#3D4FB2" stopOpacity="0.12" />
                <stop offset="1" stopColor="#3D4FB2" stopOpacity="0.85" />
              </linearGradient>
            </defs>
            {funnelStarts.map((x, i) => (
              <motion.path
                key={x}
                d={`M${x} 2 C ${x} 34, 300 40, 300 78`}
                stroke="url(#funnelStroke)"
                strokeWidth="2.25"
                strokeLinecap="round"
                initial={reduce ? undefined : { pathLength: 0, opacity: 0 }}
                whileInView={reduce ? undefined : { pathLength: 1, opacity: 0.8 }}
                viewport={{ once: true, amount: 0.5 }}
                transition={{ duration: 0.85, delay: 0.06 * i, ease: [0.22, 1, 0.36, 1] }}
              />
            ))}
          </svg>

          <svg
            className="absolute inset-0 h-full w-full sm:hidden"
            viewBox="0 0 600 80"
            preserveAspectRatio="none"
            fill="none"
            aria-hidden
          >
            <defs>
              <linearGradient id="funnelStrokeMobile" x1="300" y1="0" x2="300" y2="80">
                <stop stopColor="#3D4FB2" stopOpacity="0.12" />
                <stop offset="1" stopColor="#3D4FB2" stopOpacity="0.85" />
              </linearGradient>
            </defs>
            {[100, 300, 500].map((x, i) => (
              <motion.path
                key={x}
                d={`M${x} 2 C ${x} 34, 300 40, 300 78`}
                stroke="url(#funnelStrokeMobile)"
                strokeWidth="2.25"
                strokeLinecap="round"
                initial={reduce ? undefined : { pathLength: 0, opacity: 0 }}
                whileInView={reduce ? undefined : { pathLength: 1, opacity: 0.8 }}
                viewport={{ once: true, amount: 0.5 }}
                transition={{ duration: 0.85, delay: 0.08 * i, ease: [0.22, 1, 0.36, 1] }}
              />
            ))}
          </svg>
        </div>

        <motion.div
          className="relative z-[1] -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-[0_10px_24px_rgba(61,79,178,0.32)] ring-4 ring-white sm:h-10 sm:w-10"
          initial={reduce ? false : { scale: 0.55, opacity: 0 }}
          whileInView={{ scale: 1, opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.35, type: "spring", stiffness: 280, damping: 16 }}
          aria-hidden
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
            <path
              d="M12 5v12M12 17l-4.5-4.5M12 17l4.5-4.5"
              stroke="currentColor"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </motion.div>
      </div>

      <p className="mt-4 text-center text-[10px] font-bold uppercase tracking-[0.16em] text-primary sm:mt-5 sm:text-[11px]">
        After · SkillCrunch Campus
      </p>

      <motion.div
        className="relative z-10 mx-auto mt-3 w-full max-w-lg overflow-hidden rounded-xl border border-primary/15 bg-[linear-gradient(145deg,#2a378a_0%,#3d4fb2_55%,#5b6fd4_100%)] px-4 py-4 text-white shadow-[0_14px_32px_rgba(61,79,178,0.2)] sm:mt-3.5 sm:rounded-2xl sm:px-6 sm:py-5"
        initial={reduce ? false : { opacity: 0, y: 16, scale: 0.98 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 0.5, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="flex flex-col items-center gap-2.5 text-center sm:gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-xs font-extrabold text-primary sm:h-11 sm:w-11 sm:text-sm">
            SC
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/65 sm:text-[11px]">
              SkillCrunch Campus
            </p>
            <p className="mt-1 text-lg font-extrabold tracking-tight sm:text-2xl">
              One connected club OS
            </p>
          </div>
        </div>
        <p className="mx-auto mt-2.5 max-w-md text-center text-[12px] leading-relaxed text-white/75 sm:mt-3 sm:text-sm">
          Events, emails, attendance, certificates, and letters — finally in one place.
        </p>
        <div className="mt-3.5 flex flex-wrap justify-center gap-1.5 sm:mt-4 sm:gap-2">
          {["Events", "Emails", "Proof", "Letters"].map((label, i) => (
            <motion.span
              key={label}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-semibold backdrop-blur-sm sm:px-3 sm:py-1.5 sm:text-[11px]"
              initial={reduce ? false : { opacity: 0, y: 6 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.38 + i * 0.06, duration: 0.3 }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#7dffb3]" />
              {label}
            </motion.span>
          ))}
        </div>
      </motion.div>
    </div>
  );
}

function MiniRegisterGraphic() {
  const reduce = useReducedMotion();
  return (
    <div className="relative h-full min-h-[170px] overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_30%_20%,#eef0fb,transparent_55%),linear-gradient(160deg,#ffffff,#f5f6fb)] p-4 sm:min-h-[210px] sm:p-5">
      <div className="rounded-xl border border-line bg-white p-4 shadow-[var(--shadow-sm)]">
        <p className="text-xs font-bold text-muted">Public link</p>
        <p className="mt-1 truncate text-sm font-extrabold text-primary">
          {siteLabels.event("robotics-2")}
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-canvas">
          <motion.div
            className="h-full rounded-full bg-primary"
            initial={{ width: reduce ? "74%" : "0%" }}
            whileInView={{ width: "74%" }}
            viewport={{ once: true }}
            transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
        <p className="mt-2 text-xs font-semibold text-muted">128 / 170 seats filled</p>
      </div>
      <div className="absolute bottom-5 right-5 rounded-xl border border-line bg-white px-3 py-2 shadow-[var(--shadow-md)] animate-float-slow">
        <p className="text-[11px] font-bold text-ink">+1 registered</p>
        <p className="text-[10px] text-muted">just now</p>
      </div>
    </div>
  );
}

function MiniEmailGraphic() {
  const reduce = useReducedMotion();
  const rows = ["Reminder · 1 day before", "Confirm registration", "Certificate ready"];
  return (
    <div className="relative h-full min-h-[170px] overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_70%_10%,rgba(255,102,196,0.12),transparent_45%),linear-gradient(160deg,#ffffff,#f8f9ff)] p-4 sm:min-h-[210px] sm:p-5">
      <div className="space-y-2">
        {rows.map((row, i) => (
          <motion.div
            key={row}
            className="flex items-center gap-3 rounded-xl border border-line bg-white px-3 py-2.5 shadow-[var(--shadow-sm)]"
            initial={reduce ? false : { opacity: 0, x: 16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.12 * i, duration: 0.4 }}
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <IconEmails size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-ink">{row}</p>
              <p className="text-[10px] text-muted">Queued · sending soon</p>
            </div>
            <span className="h-2 w-2 rounded-full bg-[#12b76a] animate-soft-pulse" />
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function MiniCertificateGraphic() {
  return (
    <div className="relative flex h-full min-h-[170px] items-center justify-center overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_50%_30%,#fff7e8,transparent_50%),linear-gradient(180deg,#ffffff,#f7f8fd)] p-4 sm:min-h-[210px] sm:p-5">
      <div className="w-full max-w-[240px] rounded-2xl border border-[#f0d9a8] bg-white p-4 text-center shadow-[var(--shadow-md)]">
        <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#fff1d6] text-[#b06a00]">
          <IconCertificates size={18} />
        </div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">Certificate</p>
        <p className="mt-1 text-sm font-extrabold text-ink">HackNight 2026</p>
        <p className="mt-1 text-[11px] text-muted">Issued to Asha Patel</p>
        <div className="mt-3 h-px bg-gradient-to-r from-transparent via-[#e8c57a] to-transparent" />
        <p className="mt-2 text-[10px] font-semibold text-primary">Ready to distribute</p>
      </div>
      <div className="absolute left-5 top-5 rounded-full bg-[#e8f8ef] px-2.5 py-1 text-[10px] font-bold text-[#0f8a55] animate-float">
        Attendance verified
      </div>
    </div>
  );
}

function MiniLettersGraphic() {
  const reduce = useReducedMotion();
  return (
    <div className="relative h-full min-h-[170px] overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_20%_80%,rgba(61,79,178,0.1),transparent_45%),linear-gradient(160deg,#ffffff,#f5f6fb)] p-4 sm:min-h-[210px] sm:p-5">
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="absolute left-1/2 w-[78%] max-w-[260px] rounded-xl border border-line bg-white p-4 shadow-[var(--shadow-sm)]"
          style={{ top: 28 + i * 18, marginLeft: `${(i - 1) * 8}px` }}
          initial={reduce ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 * i, duration: 0.4 }}
        >
          <div className="mb-2 flex items-center gap-2">
            <IconLetters size={14} className="text-primary" />
            <p className="text-xs font-bold text-ink">
              {i === 2 ? "Permission letter" : i === 1 ? "Venue request" : "Faculty approval"}
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="h-1.5 w-full rounded bg-canvas" />
            <div className="h-1.5 w-4/5 rounded bg-canvas" />
            <div className="h-1.5 w-3/5 rounded bg-canvas" />
          </div>
        </motion.div>
      ))}
    </div>
  );
}

const features = [
  {
    eyebrow: "Events & registration",
    title: "Share one link. Fill the hall.",
    body: "Publish events, open public registration, and track seats in real time — no Google Forms chain.",
    replaces: ["Google Forms", "Excel sheets"],
    icon: IconEvents,
    graphic: MiniRegisterGraphic,
    align: "left" as const,
  },
  {
    eyebrow: "Email automation",
    title: "Reminders that send themselves.",
    body: "Templates for confirmations, reminders, and alerts — sent from the same workspace your club already uses.",
    replaces: ["Manual Gmail blasts", "Forgot reminders"],
    icon: IconEmails,
    graphic: MiniEmailGraphic,
    align: "right" as const,
  },
  {
    eyebrow: "Attendance & certificates",
    title: "Proof when the event ends.",
    body: "Capture attendance and issue certificates from one flow — showcase ready for students and clubs.",
    replaces: ["Paper sheets", "Canva cert chaos"],
    icon: IconCertificates,
    graphic: MiniCertificateGraphic,
    align: "left" as const,
  },
  {
    eyebrow: "Letters & reports",
    title: "College paperwork, without the scramble.",
    body: "Permission letters, venue docs, photos, and reports — generated and stored with the event.",
    replaces: ["Word drafts", "Lost Drive folders"],
    icon: IconLetters,
    graphic: MiniLettersGraphic,
    align: "right" as const,
  },
];

export default function SolutionShowcase() {
  const reduce = useReducedMotion();

  return (
    <section id="solution" className="relative scroll-mt-20 overflow-hidden bg-white px-4 py-12 sm:scroll-mt-24 sm:px-6 sm:py-20 lg:py-24">
      <div className="pointer-events-none absolute -left-24 top-40 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-20 h-72 w-72 rounded-full bg-accent/10 blur-3xl" />

      <div className="relative mx-auto max-w-6xl">
        <Reveal className="mx-auto max-w-3xl text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary sm:text-xs">
            The solution
          </p>
          <h2 className="mt-2.5 text-[1.35rem] font-extrabold tracking-[-0.03em] text-ink sm:mt-4 sm:text-4xl sm:leading-[1.15] lg:text-[2.75rem]">
            One club workspace.
            <span className="mt-1.5 block bg-[linear-gradient(110deg,#3d4fb2_10%,#6b7de8_55%,#ff66c4)] bg-clip-text text-transparent sm:mt-3">
              Everything connected.
            </span>
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-[13px] font-medium leading-relaxed text-muted sm:mt-5 sm:text-base">
            Events, people, emails, and proof — pulled into one place your club can actually run from.
          </p>
        </Reveal>

        <ConvergenceGraphic />

        <div className="mt-10 space-y-10 sm:mt-16 sm:space-y-14 lg:mt-20 lg:space-y-16">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            const Graphic = feature.graphic;
            const reverse = feature.align === "right";

            return (
              <div key={feature.title}>
                <div className="grid items-center gap-5 lg:grid-cols-2 lg:gap-14">
                  <Reveal delay={0.05} className={reverse ? "lg:order-2" : ""}>
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/15 bg-primary-soft px-2.5 py-1 text-[10px] font-bold text-primary sm:gap-2 sm:px-3 sm:text-xs">
                      <Icon size={12} />
                      {feature.eyebrow}
                    </div>
                    <h3 className="mt-3 text-xl font-extrabold tracking-tight text-ink sm:mt-4 sm:text-3xl">
                      {feature.title}
                    </h3>
                    <p className="mt-2 max-w-md text-[13px] leading-relaxed text-muted sm:mt-3 sm:text-base">
                      {feature.body}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-1.5 sm:mt-5 sm:gap-2">
                      {feature.replaces.map((item) => (
                        <span
                          key={item}
                          className="rounded-full border border-line bg-canvas px-2.5 py-0.5 text-[10px] font-semibold text-muted line-through decoration-primary/40 sm:px-3 sm:py-1 sm:text-[11px]"
                        >
                          {item}
                        </span>
                      ))}
                      <span className="rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold text-white sm:px-3 sm:py-1 sm:text-[11px]">
                        Solved in Campus
                      </span>
                    </div>
                  </Reveal>

                  <Reveal delay={0.12} className={reverse ? "lg:order-1" : ""}>
                    <motion.div
                      whileHover={reduce ? undefined : { y: -4 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden rounded-[18px] border border-line shadow-[var(--shadow-md)] sm:rounded-[22px]"
                    >
                      <Graphic />
                    </motion.div>
                  </Reveal>
                </div>

                {index < features.length - 1 ? (
                  <div className="mt-10 hidden justify-center lg:flex">
                    <motion.div
                      className="h-10 w-px origin-top bg-gradient-to-b from-primary/40 to-transparent"
                      initial={reduce ? false : { scaleY: 0 }}
                      whileInView={{ scaleY: 1 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.5 }}
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
