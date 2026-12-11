"use client";

import { EventCoverPicker } from "@/components/events/EventCoverPicker";
import { EventCoverArt, hasEventCover } from "@/components/events/EventCoverArt";
import { Button, Panel } from "@/components/ui";
import {
  COVER_PRESETS,
  presetsForCategory,
  renderCoverPreset,
  suggestCoverCategory,
} from "@/lib/event-covers";
import { formatWhen } from "@/lib/format";
import type { EventItem } from "@/lib/api";

export function SetupBannerStep({
  event,
  clubName,
  onSaved,
}: {
  event: EventItem;
  clubName?: string | null;
  onSaved: (event: EventItem) => void;
}) {
  const overlay = {
    title: event.title,
    clubName: clubName ?? event.club?.name ?? undefined,
    date: formatWhen(event.starts_at) || undefined,
    venue: event.venue ?? undefined,
  };

  async function downloadSquare() {
    const category = suggestCoverCategory(event.title);
    const preset =
      COVER_PRESETS.find((item) => item.id === event.cover_preset) ??
      presetsForCategory(category)[0] ??
      COVER_PRESETS[0];
    const file = await renderCoverPreset(preset, { ...overlay, size: "square" });
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
      <Panel title="Preview" subtitle="16:9 public page banner" action={
        <Button type="button" variant="secondary" size="sm" onClick={() => void downloadSquare()}>
          Download 1:1
        </Button>
      }>
        <div className="overflow-hidden rounded-xl border border-line bg-canvas">
          <div className="aspect-[16/9]">
            {hasEventCover(event) ? (
              <EventCoverArt event={event} />
            ) : (
              <div className="flex h-full items-center justify-center px-6 text-center text-sm text-muted">
                Choose a look on the right. It will show here as the public cover.
              </div>
            )}
          </div>
        </div>
      </Panel>
      <Panel title="Choose a cover" subtitle="Suggested looks, library, or upload — no AI">
        <EventCoverPicker embedded event={event} overlay={overlay} onSaved={onSaved} />
      </Panel>
    </div>
  );
}
