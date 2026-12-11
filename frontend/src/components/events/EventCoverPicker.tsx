"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { clubApi, eventApi, firstError, type EventItem } from "@/lib/api";
import { resolveMediaUrl, assertUploadableImage } from "@/lib/media";
import { useAuthStore } from "@/store/auth";
import {
  COVER_CATEGORIES,
  COVER_IDEAL,
  presetsForCategory,
  readImageMeta,
  suggestCoverCategory,
  type CoverCategory,
  type CoverPreset,
} from "@/lib/event-covers";
import { EventCoverArt, hasEventCover } from "@/components/events/EventCoverArt";
import { Button, Sheet, Tabs, Toast } from "@/components/ui";
import { IconCheck, IconEvents } from "@/components/icons";
import { cn } from "@/lib/cn";

type LibraryCover = { id: number; url: string; alt?: string | null };

function normalizeLibrary(raw: unknown): LibraryCover[] {
  const list = Array.isArray(raw) ? raw : raw && typeof raw === "object" ? Object.values(raw) : [];
  return list.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as { id?: unknown; url?: unknown; alt?: unknown };
    const url = resolveMediaUrl(typeof row.url === "string" ? row.url : null);
    if (typeof row.id !== "number" || !url) return [];
    return [{ id: row.id, url, alt: typeof row.alt === "string" ? row.alt : null }];
  });
}

type PendingCover =
  | { kind: "preset"; preset: CoverPreset }
  | { kind: "library"; id: number; url: string; alt?: string | null }
  | { kind: "file"; file: File; preview: string };

type Props = {
  open?: boolean;
  onClose?: () => void;
  event: EventItem;
  onSaved: (event: EventItem) => void;
  embedded?: boolean;
  overlay?: { title?: string; clubName?: string; date?: string; venue?: string };
};

export function EventCoverPicker({
  open = true,
  onClose,
  event,
  onSaved,
  embedded = false,
  overlay,
}: Props) {
  const { token, club } = useAuthStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const suggested = suggestCoverCategory(event.title);
  const [tab, setTab] = useState<"suggested" | "library" | "upload">("suggested");
  const [category, setCategory] = useState<CoverCategory | "All">(suggested);
  const [library, setLibrary] = useState<LibraryCover[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingCover | null>(null);

  const presets = useMemo(() => presetsForCategory(category), [category]);
  const replacing = hasEventCover(event);

  useEffect(() => {
    if (!open && !embedded) return;
    setCategory(suggestCoverCategory(event.title));
    setTab("suggested");
    setError(null);
    setHint(null);
    setPending(null);
  }, [open, embedded, event.title]);

  useEffect(() => {
    if ((!open && !embedded) || !token || !club) return;
    clubApi
      .listMedia(token, club.id, "event_cover")
      .then((res) => setLibrary(normalizeLibrary(res.data)))
      .catch(() => setLibrary([]));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [open, embedded, token, club?.id]);

  useEffect(() => {
    return () => {
      if (pending?.kind === "file") URL.revokeObjectURL(pending.preview);
    };
  }, [pending]);

  function clearPending() {
    setPending((current) => {
      if (current?.kind === "file") URL.revokeObjectURL(current.preview);
      return null;
    });
    setHint(null);
  }

  function choosePreset(preset: CoverPreset) {
    if (event.cover_preset === preset.id) {
      clearPending();
      return;
    }
    setPending((current) => {
      if (current?.kind === "file") URL.revokeObjectURL(current.preview);
      return { kind: "preset", preset };
    });
    setError(null);
  }

  function chooseLibrary(item: LibraryCover) {
    if (event.cover_url === item.url) {
      clearPending();
      return;
    }
    setPending((current) => {
      if (current?.kind === "file") URL.revokeObjectURL(current.preview);
      return { kind: "library", id: item.id, url: item.url, alt: item.alt };
    });
    setError(null);
  }

  async function chooseFile(file: File) {
    setHint(null);
    setError(null);
    const problem = assertUploadableImage(file, COVER_IDEAL.maxMb);
    if (problem) {
      setError(problem);
      return;
    }
    try {
      const meta = await readImageMeta(file);
      const ratio = meta.width / meta.height;
      const ideal = COVER_IDEAL.width / COVER_IDEAL.height;
      if (Math.abs(ratio - ideal) > 0.12 || meta.width < 1200) {
        setHint(`Uploaded ${meta.width}×${meta.height}. Ideal is ${COVER_IDEAL.label} (${COVER_IDEAL.ratio}).`);
      }
    } catch {
      // allow upload
    }
    const preview = URL.createObjectURL(file);
    setPending((current) => {
      if (current?.kind === "file") URL.revokeObjectURL(current.preview);
      return { kind: "file", file, preview };
    });
  }

  async function confirmUpdate() {
    if (!pending || !token || !club) {
      if (!token || !club) setError("Sign in to save a cover.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let res;
      if (pending.kind === "preset") {
        if (embedded && overlay) {
          const { renderCoverPreset } = await import("@/lib/event-covers");
          const file = await renderCoverPreset(pending.preset, overlay);
          res = await eventApi.setCover(token, club.id, event.id, { file });
        } else {
          res = await eventApi.setCover(token, club.id, event.id, { preset: pending.preset.id });
        }
      } else if (pending.kind === "library") {
        res = await eventApi.setCover(token, club.id, event.id, { mediaId: pending.id });
      } else {
        res = await eventApi.setCover(token, club.id, event.id, { file: pending.file });
      }

      const next = res.data;
      if (pending.kind === "preset" && !next?.cover_preset && !next?.cover_url) {
        throw new Error("Cover did not save. Try again.");
      }
      if (pending.kind === "file" || (pending.kind === "preset" && embedded)) {
        const refreshed = await clubApi.listMedia(token, club.id, "event_cover");
        setLibrary(normalizeLibrary(refreshed.data));
      }
      onSaved(next);
      clearPending();
      onClose?.();
    } catch (err) {
      setError(firstError(err));
    } finally {
      setBusy(false);
    }
  }

  async function removeLibrary(id: number) {
    if (!token || !club) return;
    setBusy(true);
    setError(null);
    try {
      await clubApi.deleteMedia(token, club.id, id);
      setLibrary((prev) => prev.filter((item) => item.id !== id));
      if (pending?.kind === "library" && pending.id === id) clearPending();
    } catch (err) {
      setError(firstError(err));
    } finally {
      setBusy(false);
    }
  }

  const selectedPresetId = pending?.kind === "preset" ? pending.preset.id : null;
  const selectedLibraryId = pending?.kind === "library" ? pending.id : null;

  const toolbar = (
        <div className="space-y-2">
          <Tabs
            variant="contained"
            value={tab}
            onChange={(id) => setTab(id as typeof tab)}
            items={[
              { id: "suggested", label: "Suggested" },
              { id: "library", label: "Library", count: library.length || undefined },
              { id: "upload", label: "Upload" },
            ]}
          />
          {tab === "suggested" ? (
            <div className="event-tab-scroller">
              <CategoryChip active={category === "All"} onClick={() => setCategory("All")}>
                All
              </CategoryChip>
              {COVER_CATEGORIES.map((item) => (
                <CategoryChip
                  key={item}
                  active={category === item}
                  highlight={item === suggested && category !== item}
                  onClick={() => setCategory(item)}
                >
                  {item}
                  {item === suggested ? " · match" : ""}
                </CategoryChip>
              ))}
            </div>
          ) : null}
        </div>
  );

  const footer = pending ? (
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1 sm:flex-none" disabled={busy} onClick={clearPending}>
              Cancel
            </Button>
            <Button className="flex-1" disabled={busy} onClick={() => void confirmUpdate()}>
              {busy ? "Updating…" : replacing ? "Update cover" : "Use this cover"}
            </Button>
          </div>
        ) : (
          <p className="text-[12px] font-medium text-muted">Choose a cover, then confirm to update the event.</p>
        );

  const body = (
      <div className="space-y-2.5">
        <Toast message={error} tone="danger" />
        <Toast message={hint} tone="muted" />

        {pending ? (
          <div className="flex items-center gap-3 rounded-2xl border border-primary/25 bg-primary-soft px-3 py-2.5">
            <div className="relative h-12 w-[4.5rem] shrink-0 overflow-hidden rounded-lg border border-white/70">
              {pending.kind === "preset" ? (
                <EventCoverArt event={{ cover_preset: pending.preset.id }} />
              ) : (
                <img
                  src={pending.kind === "file" ? pending.preview : resolveMediaUrl(pending.url) ?? pending.url}
                  alt=""
                  className="block h-full w-full object-cover"
                />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-primary">
                {replacing ? "Replace the current cover?" : "Use this cover?"}
              </p>
              <p className="mt-0.5 truncate text-[12px] text-primary/80">
                {pending.kind === "preset"
                  ? pending.preset.label
                  : pending.kind === "library"
                    ? pending.alt || "Saved cover"
                    : pending.file.name}
              </p>
            </div>
          </div>
        ) : null}

        {tab === "suggested" ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {presets.map((preset) => {
              const current = event.cover_preset === preset.id;
              const selected = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={busy}
                  onClick={() => choosePreset(preset)}
                  className={cn(
                    "group relative aspect-[16/9] overflow-hidden rounded-xl border text-left transition",
                    selected || current ? "border-primary ring-2 ring-primary/30" : "border-line hover:border-primary/35",
                    busy && "opacity-55",
                  )}
                >
                  <span className="absolute inset-0 overflow-hidden">
                    <EventCoverArt event={{ cover_preset: preset.id }} />
                  </span>
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/70 to-transparent px-2.5 pb-2 pt-6">
                    <span className="block truncate text-[11px] font-bold text-white">{preset.label}</span>
                    <span className="block truncate text-[10px] text-white/75">{preset.category}</span>
                  </span>
                  {selected || current ? (
                    <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-primary shadow-sm">
                      <IconCheck size={12} />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {tab === "library" ? (
          library.length === 0 ? (
            <EmptyLibrary onUpload={() => setTab("upload")} />
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {library.map((item) => {
                const current = event.cover_url === item.url;
                const selected = selectedLibraryId === item.id;
                return (
                  <div
                    key={item.id}
                    className={cn(
                      "relative overflow-hidden rounded-xl border",
                      selected || current ? "border-primary ring-2 ring-primary/30" : "border-line",
                    )}
                  >
                    <button
                      type="button"
                      disabled={busy}
                      className="relative block aspect-[16/9] w-full"
                      onClick={() => chooseLibrary(item)}
                    >
                      <img
                        src={resolveMediaUrl(item.url) ?? item.url}
                        alt=""
                        className="absolute inset-0 block h-full w-full object-cover"
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/65 to-transparent px-2.5 pb-2 pt-5">
                        <span className="block truncate text-[11px] font-bold text-white">
                          {item.alt || "Saved cover"}
                        </span>
                      </span>
                      {selected || current ? (
                        <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-primary shadow-sm">
                          <IconCheck size={12} />
                        </span>
                      ) : null}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className="absolute left-1.5 top-1.5 rounded-full bg-ink/55 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm hover:bg-danger"
                      onClick={() => removeLibrary(item.id)}
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>
          )
        ) : null}

        {tab === "upload" ? (
          <div className="space-y-3">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void chooseFile(file);
                e.target.value = "";
              }}
            />
            {pending?.kind === "file" ? (
              <div className="overflow-hidden rounded-2xl border border-line">
                <div className="aspect-[16/9] bg-canvas">
                  <img src={pending.preview} alt="" className="h-full w-full object-cover" />
                </div>
                <p className="truncate px-3 py-2 text-[12px] font-semibold text-muted">{pending.file.name}</p>
              </div>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => fileRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-canvas px-4 py-9 text-center transition hover:border-primary/35 hover:bg-primary-soft/35"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-primary shadow-[var(--shadow-sm)]">
                  <IconEvents size={18} />
                </span>
                <p className="text-sm font-bold text-ink">Upload a cover</p>
                <p className="max-w-xs text-[12px] text-muted">
                  JPG, PNG, or WebP · {COVER_IDEAL.label} · max {COVER_IDEAL.maxMb} MB
                </p>
              </button>
            )}
            <Button variant="secondary" className="w-full" disabled={busy} onClick={() => fileRef.current?.click()}>
              {pending?.kind === "file" ? "Choose a different image" : "Choose image"}
            </Button>
          </div>
        ) : null}
      </div>
  );

  if (embedded) {
    return (
      <div className="space-y-4">
        {toolbar}
        {body}
        <div className="border-t border-line pt-3">{footer}</div>
      </div>
    );
  }

  return (
    <Sheet
      open={open}
      onClose={() => {
        if (busy) return;
        clearPending();
        onClose?.();
      }}
      busy={busy}
      wide
      title="Event cover"
      subtitle={`${COVER_IDEAL.label} · ${COVER_IDEAL.ratio} · max ${COVER_IDEAL.maxMb} MB`}
      toolbar={toolbar}
      footer={footer}
    >
      {body}
    </Sheet>
  );
}
function CategoryChip({
  children,
  active,
  highlight,
  onClick,
}: {
  children: ReactNode;
  active?: boolean;
  highlight?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "mr-1.5 shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition last:mr-0",
        active
          ? "bg-primary text-white"
          : highlight
            ? "bg-primary-soft text-primary"
            : "border border-line bg-white text-muted hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

function EmptyLibrary({ onUpload }: { onUpload: () => void }) {
  return (
    <div className="rounded-2xl border border-line bg-canvas px-4 py-8 text-center">
      <p className="text-sm font-bold text-ink">No saved covers yet</p>
      <p className="mt-1 text-[13px] text-muted">Upload once and reuse on later events.</p>
      <Button className="mt-4" variant="secondary" onClick={onUpload}>
        Upload a cover
      </Button>
    </div>
  );
}
