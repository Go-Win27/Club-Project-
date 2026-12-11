"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  clubApi,
  eventApi,
  firstError,
  type ClubPhoto,
  type EventItem,
} from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { sitePaths } from "@/lib/site";
import { assertUploadableImage, resolveMediaUrl } from "@/lib/media";
import { ClubGallery } from "@/components/public/ClubGallery";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Panel,
  Select,
  Skeleton,
  StatCard,
  Tabs,
  Textarea,
  Toast,
} from "@/components/ui";
import { IconImage, IconPlus, IconProfile } from "@/components/icons";
import { cn } from "@/lib/cn";

const ALL = "all";

export default function GalleryPage() {
  const { token, club } = useAuthStore();
  const [photos, setPhotos] = useState<ClubPhoto[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"browse" | "manage">("browse");

  const [uploadEventId, setUploadEventId] = useState(ALL);
  const [uploadAlt, setUploadAlt] = useState("");
  const [uploadTakenAt, setUploadTakenAt] = useState("");
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);

  const [editId, setEditId] = useState<number | null>(null);
  const [editAlt, setEditAlt] = useState("");
  const [editEventId, setEditEventId] = useState(ALL);
  const [editTakenAt, setEditTakenAt] = useState("");

  const reload = useCallback(async () => {
    if (!token || !club) return;
    const [mediaRes, eventsRes] = await Promise.all([
      clubApi.listMedia(token, club.id, "gallery"),
      eventApi.list(token, club.id),
    ]);
    setPhotos(mediaRes.data ?? []);
    setEvents(eventsRes.data ?? []);
  }, [token, club]);

  useEffect(() => {
    if (!token || !club) return;
    let cancelled = false;
    setLoading(true);
    reload()
      .catch((err) => {
        if (!cancelled) setError(firstError(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, reload]);

  const eventOptions = useMemo(
    () =>
      [...events]
        .sort((a, b) => String(b.starts_at ?? "").localeCompare(String(a.starts_at ?? "")))
        .map((event) => ({
          id: String(event.id),
          label: event.title,
          startsAt: event.starts_at ?? null,
        })),
    [events],
  );

  const linkedCount = photos.filter((photo) => photo.event_id).length;
  const yearCount = useMemo(() => {
    const years = new Set<string>();
    for (const photo of photos) {
      const stamp = photo.taken_at || photo.created_at;
      if (!stamp) continue;
      const date = new Date(stamp);
      if (!Number.isNaN(date.getTime())) years.add(String(date.getFullYear()));
    }
    return years.size;
  }, [photos]);

  function queueFiles(list: FileList | null) {
    if (!list?.length) return;
    setError(null);
    const next: File[] = [];
    for (const file of Array.from(list)) {
      const problem = assertUploadableImage(file);
      if (problem) {
        setError(problem);
        return;
      }
      next.push(file);
    }
    setPendingFiles((current) => [...current, ...next].slice(0, 24));
  }

  async function uploadQueued() {
    if (!token || !club || pendingFiles.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      const eventId = uploadEventId === ALL ? null : Number(uploadEventId);
      const takenAt = uploadTakenAt ? new Date(uploadTakenAt).toISOString() : null;
      const count = pendingFiles.length;
      for (const file of pendingFiles) {
        await clubApi.uploadMedia(token, club.id, file, "gallery", {
          alt: uploadAlt.trim() || undefined,
          eventId,
          takenAt,
        });
      }
      setPendingFiles([]);
      setUploadAlt("");
      await reload();
      setMessage(count === 1 ? "Photo added." : `${count} photos added.`);
      setView("browse");
    } catch (err) {
      setError(firstError(err));
    } finally {
      setUploading(false);
    }
  }

  function startEdit(photo: ClubPhoto) {
    setEditId(photo.id);
    setEditAlt(photo.alt ?? "");
    setEditEventId(photo.event_id ? String(photo.event_id) : ALL);
    const stamp = photo.taken_at || photo.event?.starts_at || photo.created_at;
    setEditTakenAt(stamp ? toLocalInput(stamp) : "");
    setView("manage");
  }

  async function saveEdit() {
    if (!token || !club || editId == null) return;
    setSavingId(editId);
    setError(null);
    try {
      await clubApi.updateMedia(token, club.id, editId, {
        alt: editAlt.trim() || null,
        event_id: editEventId === ALL ? null : Number(editEventId),
        taken_at: editTakenAt ? new Date(editTakenAt).toISOString() : null,
      });
      await reload();
      setEditId(null);
      setMessage("Photo updated.");
    } catch (err) {
      setError(firstError(err));
    } finally {
      setSavingId(null);
    }
  }

  async function removePhoto(id: number) {
    if (!token || !club) return;
    setError(null);
    try {
      await clubApi.deleteMedia(token, club.id, id);
      setPhotos((current) => current.filter((photo) => photo.id !== id));
      if (editId === id) setEditId(null);
      setMessage("Photo removed.");
    } catch (err) {
      setError(firstError(err));
    }
  }

  const editing = editId != null ? photos.find((photo) => photo.id === editId) : null;

  return (
    <>
      <PageHeader
        kicker="Club"
        title="Gallery"
        subtitle="Upload moments, tag them to events, and browse by year or month. These photos appear on your public page."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button href={sitePaths.profile} variant="secondary" size="sm">
              <IconProfile size={14} />
              Club profile
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setView("manage");
                setEditId(null);
              }}
            >
              <IconPlus size={14} />
              Add photos
            </Button>
          </div>
        }
      />

      <main className="animate-rise page-main page-stack">
        <Toast message={error} tone="danger" />
        <Toast message={message} />

        {loading && photos.length === 0 ? (
          <div className="page-stack">
            <div className="grid gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-[6.75rem]" />
              ))}
            </div>
            <Skeleton className="h-64" />
          </div>
        ) : (
          <>
            <section className="grid gap-3 sm:grid-cols-3">
              <StatCard label="Photos" value={photos.length} caption="On your public Photos tab" />
              <StatCard label="Event albums" value={linkedCount} caption="Tagged to a club event" />
              <StatCard label="Years" value={yearCount} caption="From photo or event dates" />
            </section>

            <Tabs
              items={[
                { id: "browse", label: "Browse", count: photos.length },
                { id: "manage", label: "Manage" },
              ]}
              value={view}
              onChange={(id) => setView(id as "browse" | "manage")}
              variant="contained"
            />

            {view === "browse" ? (
              photos.length === 0 ? (
                <EmptyState
                  icon={<IconImage size={18} />}
                  title="No gallery photos yet"
                  body="Add event highlights and campus moments. Visitors will see them grouped by year, month, and event."
                  action="Add photos"
                  onAction={() => setView("manage")}
                />
              ) : (
                <Panel
                  title="Public preview"
                  subtitle="Same layout visitors see — filter by year, month, or event."
                  bodyClassName="p-0"
                >
                  <div className="p-3 sm:p-4">
                    <ClubGallery photos={photos} embedded showEventFilter />
                  </div>
                </Panel>
              )
            ) : (
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
                <Panel title="Upload" subtitle="JPG, PNG, or WebP up to 5 MB each. Link to an event so albums stay tidy.">
                  <div className="grid gap-4">
                    <Field label="Event album" hint="Optional — uses the event date for year/month grouping.">
                      <Select value={uploadEventId} onChange={(e) => {
                        const value = e.target.value;
                        setUploadEventId(value);
                        if (value !== ALL) {
                          const event = events.find((item) => String(item.id) === value);
                          if (event?.starts_at && !uploadTakenAt) {
                            setUploadTakenAt(toLocalInput(event.starts_at));
                          }
                        }
                      }}>
                        <option value={ALL}>General gallery (no event)</option>
                        {eventOptions.map((event) => (
                          <option key={event.id} value={event.id}>{event.label}</option>
                        ))}
                      </Select>
                    </Field>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Caption" hint="Optional short alt text">
                        <Input
                          value={uploadAlt}
                          onChange={(e) => setUploadAlt(e.target.value)}
                          placeholder="Closing day team photo"
                          maxLength={160}
                        />
                      </Field>
                      <Field label="Photo date" hint="Drives year and month filters">
                        <Input
                          type="datetime-local"
                          value={uploadTakenAt}
                          onChange={(e) => setUploadTakenAt(e.target.value)}
                        />
                      </Field>
                    </div>

                    <label
                      className={cn(
                        "flex min-h-[9rem] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-canvas/70 px-4 text-center transition hover:border-primary/40 hover:bg-primary-soft/40",
                        uploading && "pointer-events-none opacity-60",
                      )}
                    >
                      <IconImage size={20} className="text-muted" />
                      <span className="text-sm font-bold text-ink">
                        {pendingFiles.length ? `${pendingFiles.length} ready to upload` : "Drop or choose photos"}
                      </span>
                      <span className="text-[12px] font-medium text-muted">Select multiple images at once</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        multiple
                        className="hidden"
                        disabled={uploading}
                        onChange={(e) => {
                          queueFiles(e.target.files);
                          e.currentTarget.value = "";
                        }}
                      />
                    </label>

                    {pendingFiles.length > 0 ? (
                      <div className="grid gap-2">
                        <div className="flex flex-wrap gap-2">
                          {pendingFiles.map((file) => (
                            <Badge key={`${file.name}-${file.size}`} tone="muted">{file.name}</Badge>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button onClick={uploadQueued} disabled={uploading}>
                            {uploading ? "Uploading…" : `Upload ${pendingFiles.length}`}
                          </Button>
                          <Button variant="secondary" disabled={uploading} onClick={() => setPendingFiles([])}>
                            Clear
                          </Button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </Panel>

                <Panel
                  title="Library"
                  subtitle="Edit captions, re-tag events, or remove photos."
                  action={<Badge tone="muted">{photos.length}</Badge>}
                >
                  {photos.length === 0 ? (
                    <EmptyState
                      className="border-0 bg-transparent px-2 py-6"
                      icon={<IconImage size={18} />}
                      title="Nothing to manage"
                      body="Upload your first photos on the left."
                    />
                  ) : (
                    <div className="grid gap-3">
                      {editing ? (
                        <div className="rounded-2xl border border-primary/25 bg-primary-soft/30 p-3.5">
                          <div className="mb-3 flex items-center gap-3">
                            <img
                              src={resolveMediaUrl(editing.url) ?? editing.url}
                              alt=""
                              className="h-16 w-20 rounded-xl object-cover"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-ink">Edit photo</p>
                              <p className="text-[12px] text-muted">
                                {editing.event?.title ?? "General gallery"}
                              </p>
                            </div>
                          </div>
                          <div className="grid gap-3">
                            <Field label="Caption">
                              <Textarea
                                rows={2}
                                value={editAlt}
                                onChange={(e) => setEditAlt(e.target.value)}
                                maxLength={160}
                              />
                            </Field>
                            <Field label="Event">
                              <Select value={editEventId} onChange={(e) => setEditEventId(e.target.value)}>
                                <option value={ALL}>General gallery</option>
                                {eventOptions.map((event) => (
                                  <option key={event.id} value={event.id}>{event.label}</option>
                                ))}
                              </Select>
                            </Field>
                            <Field label="Photo date">
                              <Input
                                type="datetime-local"
                                value={editTakenAt}
                                onChange={(e) => setEditTakenAt(e.target.value)}
                              />
                            </Field>
                            <div className="flex flex-wrap gap-2">
                              <Button onClick={saveEdit} disabled={savingId === editing.id}>
                                {savingId === editing.id ? "Saving…" : "Save"}
                              </Button>
                              <Button variant="secondary" onClick={() => setEditId(null)}>Cancel</Button>
                            </div>
                          </div>
                        </div>
                      ) : null}

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {photos.map((photo) => {
                          const src = resolveMediaUrl(photo.url) ?? photo.url;
                          return (
                            <div key={photo.id} className="group relative overflow-hidden rounded-xl border border-line bg-canvas">
                              <img src={src} alt={photo.alt || ""} className="aspect-[4/3] w-full object-cover" />
                              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/70 to-transparent px-2 pb-2 pt-6">
                                <p className="truncate text-[11px] font-semibold text-white">
                                  {photo.event?.title ?? "General"}
                                </p>
                              </div>
                              <div className="absolute right-1.5 top-1.5 flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                                <button
                                  type="button"
                                  className="rounded-md bg-white/95 px-1.5 py-0.5 text-[10px] font-bold text-ink shadow-sm"
                                  onClick={() => startEdit(photo)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="rounded-md bg-white/95 px-1.5 py-0.5 text-[10px] font-bold text-danger shadow-sm"
                                  onClick={() => removePhoto(photo.id)}
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </Panel>
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
}

function toLocalInput(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
