"use client";

import { useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import { createPortal } from "react-dom";
import type { ClubPhoto } from "@/lib/api";
import { CountPill, EmptyState, Tabs } from "@/components/ui";
import { IconChevron, IconClose, IconImage } from "@/components/icons";
import { resolveMediaUrl } from "@/lib/media";
import { useLockBodyScroll } from "@/lib/use-lock-body-scroll";
import { cn } from "@/lib/cn";

const ALL = "all";

export function ClubGallery({
  photos,
  embedded = false,
  showEventFilter = false,
}: {
  photos: ClubPhoto[];
  embedded?: boolean;
  showEventFilter?: boolean;
}) {
  const [year, setYear] = useState(ALL);
  const [month, setMonth] = useState(ALL);
  const [eventKey, setEventKey] = useState(ALL);
  const [viewer, setViewer] = useState<number | null>(null);

  const album = useMemo(() => buildAlbum(photos), [photos]);
  const yearOptions = album.years;
  const eventOptions = album.events;
  const showEvents = showEventFilter || eventOptions.length > 0;

  const yearFiltered = useMemo(
    () => album.photos.filter((photo) => year === ALL || photo.year === year),
    [album.photos, year],
  );
  const monthOptions = useMemo(
    () => album.months.filter((item) => year === ALL || item.year === year),
    [album.months, year],
  );
  const monthFiltered = useMemo(
    () => yearFiltered.filter((photo) => month === ALL || photo.monthKey === month),
    [month, yearFiltered],
  );
  const visible = useMemo(
    () => monthFiltered.filter((photo) => eventKey === ALL || photo.eventKey === eventKey),
    [eventKey, monthFiltered],
  );
  const groups = useMemo(() => {
    if (eventKey !== ALL || (showEvents && eventOptions.length > 0 && year === ALL && month === ALL)) {
      return groupByEvent(visible);
    }
    return groupByMonth(visible);
  }, [eventKey, eventOptions.length, month, showEvents, visible, year]);

  useEffect(() => {
    setMonth(ALL);
  }, [year]);

  useEffect(() => {
    setViewer(null);
  }, [month, year, eventKey]);

  const gallery =
    photos.length === 0 ? (
      <EmptyState
        className="border-0 bg-transparent px-3 py-8"
        icon={<IconImage size={18} />}
        title="No photos yet"
        body="Gallery photos the club uploads will show up here by month, year, and event."
      />
    ) : (
      <div className={cn("grid gap-4", !embedded && "p-3 sm:p-4")}>
        {yearOptions.length > 1 ? (
          <Tabs
            items={[
              { id: ALL, label: "All years", count: photos.length },
              ...yearOptions.map((item) => ({ id: item.id, label: item.label, count: item.count })),
            ]}
            value={year}
            onChange={setYear}
            variant="contained"
          />
        ) : null}

        {monthOptions.length > 1 ? (
          <div className="event-tab-scroller min-w-0 gap-1.5">
            <FilterChip active={month === ALL} onClick={() => setMonth(ALL)} label="All months" count={yearFiltered.length} />
            {monthOptions.map((item) => (
              <FilterChip
                key={item.id}
                active={month === item.id}
                onClick={() => setMonth(item.id)}
                label={year === ALL && yearOptions.length > 1 ? item.fullLabel : item.shortLabel}
                count={item.count}
              />
            ))}
          </div>
        ) : null}

        {showEvents && eventOptions.length > 0 ? (
          <div className="event-tab-scroller min-w-0 gap-1.5">
            <FilterChip active={eventKey === ALL} onClick={() => setEventKey(ALL)} label="All events" count={monthFiltered.length} />
            {eventOptions.map((item) => (
              <FilterChip
                key={item.id}
                active={eventKey === item.id}
                onClick={() => setEventKey(item.id)}
                label={item.label}
                count={item.count}
              />
            ))}
          </div>
        ) : null}

        {groups.length === 0 ? (
          <p className="px-1 py-8 text-center text-sm text-muted">No photos in this period.</p>
        ) : (
          groups.map((group) => (
            <div key={group.id} className="grid gap-2.5">
              <div className="flex items-baseline justify-between gap-3 px-0.5">
                <h3 className="text-sm font-bold tracking-tight text-ink">{group.label}</h3>
                <p className="text-[12px] font-semibold tabular-nums text-muted">
                  {group.photos.length} {group.photos.length === 1 ? "photo" : "photos"}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {group.photos.map((photo) => {
                  const index = visible.findIndex((item) => item.id === photo.id);
                  const src = resolveMediaUrl(photo.url) ?? photo.url;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => setViewer(index)}
                      className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-canvas text-left"
                      aria-label={photo.alt || `Open photo from ${group.label}`}
                    >
                      <img
                        src={src}
                        alt={photo.alt || ""}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
                      />
                      <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/55 to-transparent px-2.5 py-2 text-[11px] font-semibold text-white opacity-0 transition group-hover:opacity-100">
                        {photo.eventTitle && eventKey === ALL ? photo.eventTitle : photo.dayLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    );

  const viewerPortal =
    viewer != null && visible[viewer] ? (
      <PhotoViewer photos={visible} index={viewer} onClose={() => setViewer(null)} onIndex={setViewer} />
    ) : null;

  if (embedded) {
    return (
      <>
        {gallery}
        {viewerPortal}
      </>
    );
  }

  return (
    <section id="photos" className="club-public-section surface-panel overflow-hidden">
      <header className="flex items-start justify-between gap-3 border-b border-line/80 px-3.5 py-2 sm:px-5 sm:py-2.5">
        <div>
          <h2 className="text-[13px] font-bold tracking-tight text-ink sm:text-[15px]">Photos</h2>
          <p className="mt-0.5 text-xs text-muted sm:text-[13px]">Moments from campus, grouped by year, month, and event.</p>
        </div>
        <CountPill value={photos.length} tone={photos.length ? "primary" : "muted"} />
      </header>
      {gallery}
      {viewerPortal}
    </section>
  );
}

function FilterChip({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold transition",
        active ? "bg-primary text-white" : "border border-line bg-white text-ink hover:border-primary/30",
      )}
    >
      {label}
      <span className={cn("tabular-nums", active ? "text-white/80" : "text-muted")}>{count}</span>
    </button>
  );
}

function PhotoViewer({
  photos,
  index,
  onClose,
  onIndex,
}: {
  photos: DatedPhoto[];
  index: number;
  onClose: () => void;
  onIndex: (index: number) => void;
}) {
  const photo = photos[index];
  const src = resolveMediaUrl(photo.url) ?? photo.url;
  const filmRef = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);
  useLockBodyScroll(true);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") onIndex((index + 1) % photos.length);
      if (event.key === "ArrowLeft") onIndex((index - 1 + photos.length) % photos.length);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [index, onClose, onIndex, photos.length]);

  useEffect(() => {
    const current = filmRef.current?.querySelector<HTMLElement>('[data-current="true"]');
    current?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [index]);

  function onTouchStart(event: TouchEvent) {
    touchX.current = event.changedTouches[0]?.clientX ?? null;
  }

  function onTouchEnd(event: TouchEvent) {
    const start = touchX.current;
    const end = event.changedTouches[0]?.clientX;
    touchX.current = null;
    if (start == null || end == null) return;
    const delta = end - start;
    if (delta > 48) onIndex((index - 1 + photos.length) % photos.length);
    else if (delta < -48) onIndex((index + 1) % photos.length);
  }

  return createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col bg-[#10121c]/95" role="dialog" aria-modal="true" aria-label="Photo viewer">
      <header className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 text-white sm:px-5">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{photo.eventTitle ?? photo.monthLabel}</p>
          <p className="mt-0.5 text-[12px] text-white/65">
            {photo.dayLabel}
            {photo.alt ? ` · ${photo.alt}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-[12px] font-semibold tabular-nums text-white/85">
            {index + 1} / {photos.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            aria-label="Close"
          >
            <IconClose size={18} />
          </button>
        </div>
      </header>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center px-12 py-2 sm:px-16"
        onClick={onClose}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {photos.length > 1 ? (
          <>
            <button
              type="button"
              className="absolute left-2 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:left-4"
              aria-label="Previous photo"
              onClick={(event) => {
                event.stopPropagation();
                onIndex((index - 1 + photos.length) % photos.length);
              }}
            >
              <IconChevron size={18} className="rotate-90" />
            </button>
            <button
              type="button"
              className="absolute right-2 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:right-4"
              aria-label="Next photo"
              onClick={(event) => {
                event.stopPropagation();
                onIndex((index + 1) % photos.length);
              }}
            >
              <IconChevron size={18} className="-rotate-90" />
            </button>
          </>
        ) : null}
        <img
          src={src}
          alt={photo.alt || ""}
          className="max-h-full max-w-full rounded-xl object-contain shadow-[var(--shadow-lg)]"
          onClick={(event) => event.stopPropagation()}
        />
      </div>

      {photos.length > 1 ? (
        <div ref={filmRef} className="event-tab-scroller shrink-0 gap-2 px-4 py-3 sm:px-5">
          {photos.map((item, i) => {
            const thumb = resolveMediaUrl(item.url) ?? item.url;
            const current = i === index;
            return (
              <button
                key={item.id}
                type="button"
                data-current={current ? "true" : undefined}
                onClick={() => onIndex(i)}
                className={cn(
                  "h-14 w-16 shrink-0 overflow-hidden rounded-lg border-2",
                  current ? "border-white" : "border-transparent opacity-70 hover:opacity-100",
                )}
                aria-label={`Photo ${i + 1}`}
              >
                <img src={thumb} alt="" className="h-full w-full object-cover" />
              </button>
            );
          })}
        </div>
      ) : (
        <div className="h-3" />
      )}
    </div>,
    document.body,
  );
}

type DatedPhoto = ClubPhoto & {
  year: string;
  monthKey: string;
  monthLabel: string;
  shortMonth: string;
  dayLabel: string;
  eventKey: string;
  eventTitle: string | null;
};

function buildAlbum(photos: ClubPhoto[]) {
  const dated = photos.map(decoratePhoto).sort((a, b) => stamp(b) - stamp(a));
  const yearMap = new Map<string, number>();
  const monthMap = new Map<string, { year: string; count: number; fullLabel: string; shortLabel: string }>();
  const eventMap = new Map<string, { label: string; count: number; order: number }>();

  for (const photo of dated) {
    yearMap.set(photo.year, (yearMap.get(photo.year) ?? 0) + 1);
    const month = monthMap.get(photo.monthKey);
    if (month) month.count += 1;
    else {
      monthMap.set(photo.monthKey, {
        year: photo.year,
        count: 1,
        fullLabel: photo.monthLabel,
        shortLabel: photo.shortMonth,
      });
    }
    const event = eventMap.get(photo.eventKey);
    if (event) event.count += 1;
    else {
      eventMap.set(photo.eventKey, {
        label: photo.eventTitle ?? "General",
        count: 1,
        order: stamp(photo),
      });
    }
  }

  const years = [...yearMap.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([id, count]) => ({ id, label: id === "undated" ? "Undated" : id, count }));

  const months = [...monthMap.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([id, item]) => ({ id, ...item }));

  const events = [...eventMap.entries()]
    .sort((a, b) => {
      if (a[0] === "general") return 1;
      if (b[0] === "general") return -1;
      return b[1].order - a[1].order;
    })
    .map(([id, item]) => ({ id, label: item.label, count: item.count }));

  return { photos: dated, years, months, events };
}

function groupByMonth(photos: DatedPhoto[]) {
  const groups: { id: string; label: string; photos: DatedPhoto[] }[] = [];
  for (const photo of photos) {
    const last = groups[groups.length - 1];
    if (last?.id === photo.monthKey) last.photos.push(photo);
    else groups.push({ id: photo.monthKey, label: photo.monthLabel, photos: [photo] });
  }
  return groups;
}

function groupByEvent(photos: DatedPhoto[]) {
  const map = new Map<string, { id: string; label: string; photos: DatedPhoto[]; order: number }>();
  for (const photo of photos) {
    const existing = map.get(photo.eventKey);
    if (existing) {
      existing.photos.push(photo);
      existing.order = Math.max(existing.order, stamp(photo));
    } else {
      map.set(photo.eventKey, {
        id: photo.eventKey,
        label: photo.eventTitle ?? "General",
        photos: [photo],
        order: stamp(photo),
      });
    }
  }
  return [...map.values()].sort((a, b) => {
    if (a.id === "general") return 1;
    if (b.id === "general") return -1;
    return b.order - a.order;
  });
}

function decoratePhoto(photo: ClubPhoto): DatedPhoto {
  const stampValue = photo.taken_at || photo.event?.starts_at || photo.created_at;
  const date = stampValue ? new Date(stampValue) : null;
  const eventTitle = photo.event?.title?.trim() || null;
  const eventKey = photo.event_id ? `event-${photo.event_id}` : "general";

  if (!date || Number.isNaN(date.getTime())) {
    return {
      ...photo,
      year: "undated",
      monthKey: "undated",
      monthLabel: "Undated",
      shortMonth: "Undated",
      dayLabel: "Date unknown",
      eventKey,
      eventTitle,
    };
  }
  return {
    ...photo,
    year: String(date.getFullYear()),
    monthKey: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
    monthLabel: date.toLocaleDateString(undefined, { month: "long", year: "numeric" }),
    shortMonth: date.toLocaleDateString(undefined, { month: "short" }),
    dayLabel: date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }),
    eventKey,
    eventTitle,
  };
}

function stamp(photo: DatedPhoto) {
  const value = photo.taken_at || photo.event?.starts_at || photo.created_at;
  if (!value) return 0;
  const date = new Date(value).getTime();
  return Number.isNaN(date) ? 0 : date;
}
