"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { IconCheck, IconChevron } from "@/components/icons";
import { sitePaths } from "@/lib/site";
import { EVENT_SETUP_STEPS, stepIndex, type EventSetupStepId } from "@/lib/event-setup";
import { cn } from "@/lib/cn";

export function EventSetupShell({
  step,
  savedLabel,
  lockedBeforeDetails,
  onStep,
  children,
  footer,
}: {
  step: EventSetupStepId;
  savedLabel?: string | null;
  lockedBeforeDetails?: boolean;
  onStep: (id: EventSetupStepId) => void;
  children: ReactNode;
  footer: ReactNode;
}) {
  const pathname = usePathname();
  const inEventDashboard = /\/dashboard\/events\/\d+\/setup\/?$/.test(pathname);
  const current = EVENT_SETUP_STEPS.find((item) => item.id === step) ?? EVENT_SETUP_STEPS[0];
  const currentIndex = stepIndex(step);

  return (
    <div className="event-setup">
      <div className="event-setup-body animate-rise page-main page-stack">
        <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div className="min-w-0">
            <Link
              href={sitePaths.events}
              className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-muted hover:text-primary"
            >
              <IconChevron size={13} className="rotate-90" />
              Back to events
            </Link>
            {inEventDashboard ? (
              <h2 className="mt-1.5 text-lg font-extrabold tracking-tight text-ink">{current.title}</h2>
            ) : (
              <h1 className="mt-1.5 text-lg font-extrabold tracking-tight text-ink">{current.title}</h1>
            )}
            <p className="mt-0.5 max-w-2xl text-[13px] leading-snug text-muted">{current.body}</p>
          </div>
          <p className="shrink-0 pb-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted">{current.eyebrow}</p>
        </header>

        <nav className="event-setup-steps" aria-label="Setup steps">
          <ol>
            {EVENT_SETUP_STEPS.map((item, index) => {
              const done = index < currentIndex;
              const active = item.id === step;
              const locked = Boolean(lockedBeforeDetails && item.id !== "details");
              return (
                <li
                  key={item.id}
                  className={cn(done && "is-done", active && "is-active", locked && "is-locked")}
                >
                  <button
                    type="button"
                    disabled={locked}
                    aria-current={active ? "step" : undefined}
                    onClick={() => onStep(item.id)}
                  >
                    <span className="event-setup-steps-dot">{done ? <IconCheck size={14} /> : index + 1}</span>
                    <span className="event-setup-steps-label">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {children}
      </div>

      <footer className="event-setup-footer">
        <p className="hidden min-w-0 truncate text-[12px] font-medium text-muted sm:block">
          {savedLabel || "Drafts save as you go."}
        </p>
        <div className="event-setup-actions">{footer}</div>
      </footer>
    </div>
  );
}
