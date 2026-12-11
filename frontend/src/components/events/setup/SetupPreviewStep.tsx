"use client";

import { useState } from "react";
import type { EventItem } from "@/lib/api";
import { PublicEventListing } from "@/components/events/PublicEventListing";
import { PublicEventRegisterCard } from "@/components/events/PublicEventRegisterCard";
import { cn } from "@/lib/cn";
import { checklistJump, type EventSetupStepId } from "@/lib/event-setup";
import { Panel } from "@/components/ui";
import { IconCheck, IconChevron } from "@/components/icons";
import { SetupEmpty } from "@/components/events/setup/setup-ui";

export function SetupPreviewStep({
  event,
  onJump,
}: {
  event: EventItem;
  onJump: (step: EventSetupStepId) => void;
}) {
  const items = event.checklist?.items ?? [];
  const remaining = items.filter((item) => !item.done).length;
  const [registerOpen, setRegisterOpen] = useState(false);

  return (
    <div className="grid gap-3">
      <Panel
        title="Checklist"
        subtitle={remaining ? `${remaining} left to review — tap to jump back` : "Ready to launch"}
        count={items.filter((i) => i.done).length}
      >
        {items.length ? (
          <div className="grid gap-1 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onJump(checklistJump(item.id))}
                className="flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left hover:bg-canvas"
              >
                <span
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                    item.done ? "bg-primary-soft text-primary" : "border border-line bg-white text-muted",
                  )}
                >
                  {item.done ? <IconCheck size={11} /> : null}
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">{item.label}</span>
                <span
                  className={cn(
                    "shrink-0 text-[11px] font-bold",
                    item.done ? "text-success" : item.required ? "text-primary" : "text-muted",
                  )}
                >
                  {item.done ? "Done" : item.required ? "Required" : "Optional"}
                </span>
                <IconChevron size={14} className="-rotate-90 text-muted" />
              </button>
            ))}
          </div>
        ) : (
          <SetupEmpty title="Checklist not ready" body="Save details first and this list will appear." />
        )}
      </Panel>

      <div className="overflow-hidden rounded-xl border border-line bg-canvas shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white px-4 py-2">
          <p className="text-[12px] font-bold text-ink">Public event page</p>
          <p className="text-[11px] text-muted">What attendees see after you launch</p>
        </div>
        <PublicEventListing event={event} preview />
        <div className="sticky-cta border-t border-line bg-white/95 px-4 py-3">
          <button type="button" className="btn-primary w-full" onClick={() => setRegisterOpen(true)}>
            Register
          </button>
        </div>
        <PublicEventRegisterCard
          event={event}
          preview
          open={registerOpen}
          onClose={() => setRegisterOpen(false)}
        />
      </div>
    </div>
  );
}
