import { cn } from "@/lib/cn";
import { eventCoverVisual, presetCss, type CoverPreset } from "@/lib/event-covers";
import { resolveMediaUrl } from "@/lib/media";

type CoverEvent = {
  cover_url?: string | null;
  cover_preset?: string | null;
  title?: string;
};

function presetPattern(preset: CoverPreset): string | undefined {
  if (preset.pattern === "dots") {
    return "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.18) 1px, transparent 0)";
  }
  if (preset.pattern === "grid") {
    return "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)";
  }
  if (preset.pattern === "waves") {
    return "repeating-linear-gradient(-12deg, transparent, transparent 18px, rgba(255,255,255,0.08) 18px, rgba(255,255,255,0.08) 20px)";
  }
  return undefined;
}

export function EventCoverArt({
  event,
  className,
  alt = "",
}: {
  event: CoverEvent;
  className?: string;
  alt?: string;
}) {
  const cover = eventCoverVisual(event);

  if (cover.kind === "preset") {
    const pattern = presetPattern(cover.preset);
    return (
      <div className={cn("relative h-full min-h-full w-full overflow-hidden", className)} aria-hidden>
        <div className="absolute inset-0" style={{ backgroundImage: presetCss(cover.preset) }} />
        {pattern ? (
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: pattern,
              backgroundSize: cover.preset.pattern === "grid" ? "40px 40px" : cover.preset.pattern === "dots" ? "28px 28px" : undefined,
            }}
          />
        ) : null}
        {cover.preset.accent ? (
          <div
            className="absolute -right-[8%] -top-[18%] h-[70%] w-[42%] rounded-full opacity-50"
            style={{ background: cover.preset.accent }}
          />
        ) : null}
      </div>
    );
  }

  if (cover.kind === "image") {
    const src = resolveMediaUrl(cover.url);
    if (!src) return null;
    return (
      <img
        src={src}
        alt={alt}
        className={cn("block h-full w-full object-cover object-center", className)}
      />
    );
  }

  return null;
}

export function hasEventCover(event: CoverEvent) {
  return eventCoverVisual(event).kind !== "none";
}
