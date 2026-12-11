"use client";

import type { ReactNode } from "react";
import type { EventLocationType } from "@/lib/api";
import { LOCATION_TYPES, detectPlatform, isOnlineType, looksLikeUrl } from "@/lib/online";
import { cn } from "@/lib/cn";
import { Badge, CheckRow, Field, Input } from "@/components/ui";
import { IconLock } from "@/components/icons";

export type LocationValues = {
  location_type: EventLocationType;
  online_url: string;
  recording_url?: string;
  recording_public?: boolean;
};

/**
 * "Where" for an event: in person / online / hybrid. The venue picker is passed
 * as children and only shown when there is a physical venue.
 */
export function EventLocationFields({
  value,
  onChange,
  showRecording = false,
  children,
}: {
  value: LocationValues;
  onChange: (patch: Partial<LocationValues>) => void;
  showRecording?: boolean;
  children: ReactNode;
}) {
  const online = isOnlineType(value.location_type);
  const platform = detectPlatform(value.online_url);
  const badLink = value.online_url.trim() !== "" && !looksLikeUrl(value.online_url);
  const badRecording = (value.recording_url ?? "").trim() !== "" && !looksLikeUrl(value.recording_url ?? "");

  return (
    <div className="grid gap-4">
      <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Event location">
        {LOCATION_TYPES.map((option) => {
          const active = value.location_type === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange({ location_type: option.id })}
              className={cn(
                "rounded-xl border p-3 text-left transition",
                active ? "border-primary bg-primary-soft" : "border-line bg-white hover:border-primary/30",
              )}
            >
              <p className={cn("text-[13px] font-bold", active ? "text-primary" : "text-ink")}>{option.label}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-muted">{option.hint}</p>
            </button>
          );
        })}
      </div>

      {online ? (
        <div className="grid gap-3 rounded-xl border border-line bg-canvas/50 p-4">
          <Field
            label="Meeting link"
            hint="Google Meet, Zoom, Teams, YouTube Live… Needed before you publish. You can change it any time — attendees always get the latest link."
            error={badLink ? "Paste the full link, starting with https://" : null}
          >
            <Input
              type="url"
              inputMode="url"
              value={value.online_url}
              onChange={(e) => onChange({ online_url: e.target.value })}
              placeholder="https://meet.google.com/abc-defg-hij"
              maxLength={500}
            />
          </Field>
          <p className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
            {platform ? <Badge tone="primary">{platform}</Badge> : null}
            <span className="inline-flex items-center gap-1">
              <IconLock size={12} />
              Kept private. Only confirmed ticket holders see a Join button, from 15 minutes before the start. Joining marks their attendance.
            </span>
          </p>
        </div>
      ) : null}

      {value.location_type !== "online" ? children : null}

      {online && showRecording ? (
        <div className="grid gap-3 rounded-xl border border-line p-4">
          <Field
            label="Recording link"
            required={false}
            hint="Add after the event (YouTube, Drive…). Registered attendees see it on their ticket."
            error={badRecording ? "Paste the full link, starting with https://" : null}
          >
            <Input
              type="url"
              inputMode="url"
              value={value.recording_url ?? ""}
              onChange={(e) => onChange({ recording_url: e.target.value })}
              placeholder="https://youtu.be/…"
              maxLength={500}
            />
          </Field>
          <CheckRow checked={Boolean(value.recording_public)} onChange={(checked) => onChange({ recording_public: checked })}>
            Also show the recording to everyone on the Online events page
          </CheckRow>
        </div>
      ) : null}
    </div>
  );
}
