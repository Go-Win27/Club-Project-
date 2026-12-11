"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { clubApi, eventApi, firstError, type ClubMember, type EventInvite, type EventItem } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { EventSetupShell } from "@/components/events/EventSetupShell";
import { useEventWorkspace } from "@/components/events/EventWorkspace";
import { SetupDetailsStep, detailsFromEvent, detailsPayload, validateDetails, type DetailsValues } from "@/components/events/setup/SetupDetailsStep";
import { SetupBannerStep } from "@/components/events/setup/SetupBannerStep";
import { SetupAnnounceStep } from "@/components/events/setup/SetupAnnounceStep";
import { SetupPeopleStep } from "@/components/events/setup/SetupPeopleStep";
import { SetupTeamStep } from "@/components/events/setup/SetupTeamStep";
import { SetupRewardsStep } from "@/components/events/setup/SetupRewardsStep";
import { SetupPreviewStep } from "@/components/events/setup/SetupPreviewStep";
import { SetupLaunchStep } from "@/components/events/setup/SetupLaunchStep";
import { Button, EmptyState, Toast } from "@/components/ui";
import { eventSetupPath } from "@/lib/event-nav";
import {
  EVENT_SETUP_STEPS,
  inferSetupStep,
  isEventSetupStep,
  stepAfter,
  stepBefore,
  type EventSetupStepId,
} from "@/lib/event-setup";
import { sitePaths } from "@/lib/site";

export function EventSetupFlow({ initialEvent }: { initialEvent?: EventItem | null }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const workspace = useEventWorkspace();
  const { token, club, hasPermission } = useAuthStore();
  const [event, setEvent] = useState<EventItem | null>(initialEvent ?? null);
  const [details, setDetails] = useState<DetailsValues>(() => detailsFromEvent(initialEvent));
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [invites, setInvites] = useState<EventInvite[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedLabel, setSavedLabel] = useState<string | null>(null);
  const announceRef = useRef<(() => Promise<void>) | null>(null);

  const requested = searchParams.get("step");
  const step: EventSetupStepId = !event
    ? "details"
    : isEventSetupStep(requested)
      ? requested
      : inferSetupStep(event);
  const locked = !event;

  const eventId = event?.id;
  const setWorkspaceEvent = workspace.setEvent;

  useEffect(() => {
    setEvent(initialEvent ?? null);
    setDetails(detailsFromEvent(initialEvent));
    // Only re-sync when the loaded event identity changes, not on every field update.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional identity sync
  }, [initialEvent?.id]);

  useEffect(() => {
    if (!token || !club || eventId == null) return;
    clubApi.members(token, club.id).then((res) => setMembers(res.data)).catch(() => undefined);
    eventApi.invites(token, club.id, eventId).then((res) => setInvites(res.data)).catch(() => undefined);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, eventId]);

  const commitEvent = useCallback(
    (next: EventItem) => {
      setEvent(next);
      setWorkspaceEvent(next);
    },
    [setWorkspaceEvent],
  );

  useEffect(() => {
    if (!token || !club || eventId == null) return;
    if (step !== "preview" && step !== "launch") return;
    eventApi
      .show(token, club.id, eventId)
      .then((res) => commitEvent(res.data))
      .catch(() => undefined);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [step, eventId, token, club?.id, commitEvent]);

  function go(next: EventSetupStepId) {
    if (!event) {
      if (next !== "details") return;
      return;
    }
    router.replace(eventSetupPath(event.id, next));
  }

  async function saveDetails(): Promise<EventItem | null> {
    if (!token || !club) return null;
    const invalid = validateDetails(details);
    if (invalid) {
      setError(invalid);
      return null;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = detailsPayload(details);
      const res = event
        ? await eventApi.update(token, club.id, event.id, payload)
        : await eventApi.create(token, club.id, payload);
      commitEvent(res.data);
      setSavedLabel("Saved just now");
      return res.data;
    } catch (err) {
      setError(firstError(err));
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function continueFrom(current: EventSetupStepId) {
    const next = stepAfter(current);
    if (current === "details") {
      const saved = await saveDetails();
      if (!saved) return;
      router.replace(eventSetupPath(saved.id, next ?? "banner"));
      return;
    }
    if (current === "announce") {
      try {
        await announceRef.current?.();
      } catch (err) {
        setError(err instanceof Error ? err.message : firstError(err));
        return;
      }
    }
    if (event && token && club && (next === "preview" || next === "launch" || current === "rewards" || current === "team" || current === "people")) {
      try {
        const res = await eventApi.show(token, club.id, event.id);
        commitEvent(res.data);
      } catch {
        /* keep local */
      }
    }
    if (next && event) go(next);
  }

  async function skip(current: EventSetupStepId) {
    const next = stepAfter(current);
    if (current === "announce") {
      try {
        await announceRef.current?.();
      } catch {
        /* skip still allowed */
      }
    }
    if (next && event) go(next);
  }

  if (!hasPermission("events.create") && !hasPermission("events.update")) {
    return (
      <EmptyState
        title="You can’t set up events"
        body="Ask a club admin to grant Create events."
        action="Back to events"
        href={sitePaths.events}
      />
    );
  }

  const currentMeta = EVENT_SETUP_STEPS.find((item) => item.id === step);
  const optional = currentMeta && !currentMeta.required && step !== "preview" && step !== "launch";
  const detailsGap = step === "details" ? validateDetails(details) : null;
  const continueDisabled = saving || Boolean(detailsGap);

  return (
    <EventSetupShell
      step={step}
      savedLabel={detailsGap ?? savedLabel}
      lockedBeforeDetails={locked}
      onStep={(id) => {
        if (locked && id !== "details") return;
        if (!event) return;
        go(id);
      }}
      footer={
        <>
          {step !== "details" ? (
            <Button type="button" variant="secondary" onClick={() => go(stepBefore(step) ?? "details")}>
              Back
            </Button>
          ) : (
            <Button type="button" variant="secondary" href={sitePaths.events}>
              Cancel
            </Button>
          )}
          {optional ? (
            <Button type="button" variant="ghost" onClick={() => void skip(step)}>
              Skip
            </Button>
          ) : null}
          {step === "launch" ? null : (
            <Button
              type="button"
              disabled={continueDisabled}
              title={detailsGap ?? undefined}
              onClick={() => void continueFrom(step)}
            >
              {saving ? "Saving…" : step === "preview" ? "Continue to launch" : "Continue"}
            </Button>
          )}
        </>
      }
    >
      <Toast message={error} tone="danger" />
      {step === "details" ? <SetupDetailsStep initial={details} onChange={setDetails} /> : null}
      {step === "banner" && event ? (
        <SetupBannerStep event={event} clubName={club?.name} onSaved={commitEvent} />
      ) : null}
      {step === "announce" && event ? (
        <SetupAnnounceStep eventId={event.id} members={members} persistRef={announceRef} />
      ) : null}
      {step === "people" && event ? <SetupPeopleStep event={event} onChange={commitEvent} /> : null}
      {step === "team" && event ? (
        <SetupTeamStep event={event} members={members} invites={invites} onChange={commitEvent} onInvites={setInvites} />
      ) : null}
      {step === "rewards" && event ? <SetupRewardsStep event={event} onChange={commitEvent} /> : null}
      {step === "preview" && event ? <SetupPreviewStep event={event} onJump={go} /> : null}
      {step === "launch" && event ? <SetupLaunchStep event={event} onJump={go} /> : null}
    </EventSetupShell>
  );
}
