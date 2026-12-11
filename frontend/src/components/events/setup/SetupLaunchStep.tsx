"use client";

import { useState } from "react";
import { eventApi, firstError, type EventItem } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { Button, Panel, Toast } from "@/components/ui";
import { sitePaths } from "@/lib/site";
import { useRouter } from "next/navigation";
import { eventPath } from "@/lib/event-nav";
import { formatWhen } from "@/lib/format";
import { checklistJump, type EventSetupStepId } from "@/lib/event-setup";
import { cn } from "@/lib/cn";
import { IconChevron } from "@/components/icons";
import { SetupNotice } from "@/components/events/setup/setup-ui";

export function SetupLaunchStep({
  event,
  onJump,
}: {
  event: EventItem;
  onJump?: (step: EventSetupStepId) => void;
}) {
  const router = useRouter();
  const { token, club } = useAuthStore();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"schedule" | "live_now" | null>(null);
  const ready = event.checklist?.ready ?? false;
  const missing = (event.checklist?.items ?? []).filter((item) => item.required && !item.done);
  const when = formatWhen(event.starts_at);

  async function launch(mode: "schedule" | "live_now") {
    if (!token || !club) return;
    setBusy(mode);
    setError(null);
    try {
      await eventApi.launch(token, club.id, event.id, mode);
      router.push(eventPath(event.id));
    } catch (err) {
      setError(firstError(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-4">
      {error ? <Toast message={error} tone="danger" /> : null}
      {!ready ? (
        <SetupNotice>
          Finish required items on Preview before going live
          {missing.length ? `: ${missing.map((item) => item.label).join(", ")}.` : "."}
        </SetupNotice>
      ) : null}

      <Panel title="How should it go live?" subtitle="Publish now. Registration opens as soon as you confirm.">
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={!ready || Boolean(busy)}
            onClick={() => void launch("live_now")}
            className={cn(
              "rounded-xl border p-4 text-left transition",
              "border-primary bg-primary-soft hover:border-primary/80",
              (!ready || busy) && "cursor-not-allowed opacity-60",
            )}
          >
            <p className="text-[13px] font-extrabold text-primary">Go live now</p>
            <p className="mt-1 text-[12px] leading-snug text-primary/80">
              Publish immediately and start the event clock now. Best if the session is already happening.
            </p>
            <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.08em] text-primary">
              {busy === "live_now" ? "Starting…" : "Publish & start"}
            </p>
          </button>
          <button
            type="button"
            disabled={!ready || Boolean(busy)}
            onClick={() => void launch("schedule")}
            className={cn(
              "rounded-xl border border-line bg-white p-4 text-left transition hover:border-primary/35",
              (!ready || busy) && "cursor-not-allowed opacity-60",
            )}
          >
            <p className="text-[13px] font-extrabold text-ink">Keep the schedule</p>
            <p className="mt-1 text-[12px] leading-snug text-muted">
              Publish now so people can register. The event goes live at {when || "the start time you set"}.
            </p>
            <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
              {busy === "schedule" ? "Publishing…" : "Publish on schedule"}
            </p>
          </button>
        </div>
        {!ready && onJump && missing.length ? (
          <div className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line">
            {missing.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onJump(checklistJump(item.id))}
                className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-canvas"
              >
                <span className="text-[13px] font-semibold text-ink">{item.label}</span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-primary">
                  Fix
                  <IconChevron size={12} className="-rotate-90" />
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </Panel>

      <div>
        <Button href={sitePaths.events} variant="ghost" size="sm">
          Finish later — keep as draft
        </Button>
      </div>
    </div>
  );
}
