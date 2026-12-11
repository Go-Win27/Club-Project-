"use client";

import { useState } from "react";
import { firstError, type TicketOnline } from "@/lib/api";
import { openOnlineSession } from "@/lib/online-join";
import { countdown, formatTime, liveJoinState } from "@/lib/online";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui";
import { IconCheck, IconExternal } from "@/components/icons";

/**
 * Join panel on the ticket page for online / hybrid events.
 * The meeting link is fetched only when the attendee presses Join, which also
 * records their attendance.
 */
export function OnlineJoinCard({
  ticketCode,
  online,
  hybrid = false,
  className,
}: {
  ticketCode: string;
  online: TicketOnline;
  hybrid?: boolean;
  className?: string;
}) {
  const now = useNow(10_000);
  const [joining, setJoining] = useState(false);
  const [joinedAt, setJoinedAt] = useState<string | null>(online.joined_at ?? null);
  const [error, setError] = useState<string | null>(null);

  const state = liveJoinState(online.join_state, online.join_opens_at, online.join_closes_at, now);
  const platform = online.platform || "the online session";
  const opensIn = countdown(online.join_opens_at, now);

  async function join() {
    setError(null);
    setJoining(true);
    try {
      await openOnlineSession(ticketCode);
      setJoinedAt((current) => current ?? new Date().toISOString());
    } catch (err) {
      setError(firstError(err) || "Could not open the session. Try again.");
    } finally {
      setJoining(false);
    }
  }

  let title = "";
  let body: React.ReactNode = null;
  let action: React.ReactNode = null;

  if (!online.can_join) {
    title = "Online session";
    body = "The Join button unlocks once your registration is confirmed.";
  } else if (state === "open") {
    title = "Your session is live";
    body = hybrid
      ? `Can't come to the venue? Join on ${platform}. Your attendance is marked when you join.`
      : `Join on ${platform}. Your attendance is marked automatically when you join.`;
    action = (
      <Button size="lg" className="w-full sm:w-auto" onClick={join} loading={joining}>
        <IconExternal size={16} />
        {joinedAt ? `Rejoin on ${online.platform ?? "the session"}` : `Join now${online.platform ? ` on ${online.platform}` : ""}`}
      </Button>
    );
  } else if (state === "upcoming") {
    title = "Online session";
    body = (
      <>
        Join opens <strong className="text-ink">{formatTime(online.join_opens_at)}</strong>
        {opensIn ? <> — in {opensIn}</> : null}. Keep this ticket handy; the button unlocks here.
      </>
    );
    action = (
      <Button size="lg" className="w-full sm:w-auto" disabled>
        Join opens {opensIn ? `in ${opensIn}` : "soon"}
      </Button>
    );
  } else if (state === "no_link") {
    title = "Online session";
    body = "The organisers haven't added the meeting link yet. It will appear here before the start — no need to re-register.";
  } else if (state === "ended") {
    title = "This session has ended";
    body = online.recording_url ? "Missed something? The recording is available." : "Thanks for joining! Watch your email for certificates and updates.";
    action = online.recording_url ? (
      <Button size="lg" variant="secondary" className="w-full sm:w-auto" href={online.recording_url}>
        Watch recording
      </Button>
    ) : null;
  } else if (state === "cancelled") {
    title = "Event cancelled";
    body = "This event was cancelled by the organisers.";
  }

  return (
    <section
      className={cn(
        "surface-panel grid gap-3 p-5",
        state === "open" && online.can_join && "border-primary/40 ring-2 ring-primary/15",
        className,
      )}
    >
      <div className="flex items-center gap-2">
        {state === "open" && online.can_join ? <span className="h-2 w-2 animate-live-breathe rounded-full bg-danger" /> : null}
        <p className="text-[15px] font-extrabold text-ink">{title}</p>
      </div>
      {body ? <p className="text-sm leading-relaxed text-muted">{body}</p> : null}
      {action}
      {joinedAt && state !== "ended" ? (
        <p className="flex items-center gap-1.5 text-[13px] font-semibold text-emerald-700">
          <IconCheck size={14} />
          Attendance marked
        </p>
      ) : null}
      {error ? <p className="text-[13px] font-semibold text-danger">{error}</p> : null}
    </section>
  );
}
