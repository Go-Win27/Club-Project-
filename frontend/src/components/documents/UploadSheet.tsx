"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { documentApi, firstError, type VaultDocument, type VaultMeta, type VaultVisibility } from "@/lib/api";
import { imagesToPdf } from "@/lib/scan-to-pdf";
import { cn } from "@/lib/cn";
import { Button, CheckRow, Field, Input, Select, Sheet, Toast } from "@/components/ui";
import { IconCamera, IconClose, IconImage, IconUpload } from "@/components/icons";
import { academicYearFor, academicYearOptions, formatBytes, parseTags, titleFromFilename } from "./vault-format";

export type UploadMode = "files" | "scan";

type QueueItem = {
  key: string;
  file: File;
  title: string;
  status: "ready" | "uploading" | "done" | "error";
  progress: number;
  error?: string;
};

type ScanPage = { key: string; file: File; url: string };

let keySeq = 0;
const nextKey = () => `u${Date.now().toString(36)}${(keySeq += 1)}`;

export function UploadSheet({
  open,
  mode,
  onClose,
  token,
  clubId,
  meta,
  defaultFolderId,
  onUploaded,
}: {
  open: boolean;
  mode: UploadMode;
  onClose: () => void;
  token: string;
  clubId: number;
  meta: VaultMeta | null;
  defaultFolderId: number | null;
  onUploaded: (doc: VaultDocument, usage?: VaultMeta["usage"]) => void;
}) {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [pages, setPages] = useState<ScanPage[]>([]);
  const [scanTitle, setScanTitle] = useState("");
  const [enhance, setEnhance] = useState(true);
  const [folderId, setFolderId] = useState<string>("");
  const [year, setYear] = useState(academicYearFor());
  const [documentDate, setDocumentDate] = useState("");
  const [eventId, setEventId] = useState("");
  const [tags, setTags] = useState("");
  const [visibility, setVisibility] = useState<VaultVisibility>("members");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const photosInput = useRef<HTMLInputElement>(null);
  const pagesRef = useRef<ScanPage[]>([]);
  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);

  const maxBytes = meta?.limits.max_upload_bytes ?? 20 * 1024 * 1024;
  const allowed = useMemo(() => new Set((meta?.limits.allowed_extensions ?? []).map((ext) => ext.toLowerCase())), [meta]);
  const yearOptions = useMemo(() => academicYearOptions(meta?.years ?? []), [meta]);
  const remaining = meta ? Math.max(0, meta.usage.quota_bytes - meta.usage.used_bytes) : Infinity;

  // Fresh form each time the sheet opens.
  useEffect(() => {
    if (!open) return;
    setQueue([]);
    setScanTitle("");
    setFolderId(defaultFolderId ? String(defaultFolderId) : "");
    setYear(academicYearFor());
    setDocumentDate("");
    setEventId("");
    setTags("");
    setVisibility("members");
    setStatus(null);
    setError(null);
    setPages((current) => {
      current.forEach((page) => URL.revokeObjectURL(page.url));
      return [];
    });
  }, [open, defaultFolderId]);

  // Free thumbnails on unmount.
  useEffect(() => () => pagesRef.current.forEach((page) => URL.revokeObjectURL(page.url)), []);

  function checkFile(file: File): string | null {
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (allowed.size > 0 && !allowed.has(ext)) {
      return `“${file.name}” is not a supported type. Use PDF, images, Word, Excel, PowerPoint, TXT, or CSV.`;
    }
    if (file.size > maxBytes) {
      return `“${file.name}” is ${formatBytes(file.size)}. The limit is ${formatBytes(maxBytes)} per file.`;
    }
    return null;
  }

  function addFiles(list: FileList | File[] | null) {
    if (!list) return;
    const problems: string[] = [];
    const items: QueueItem[] = [];
    Array.from(list).forEach((file) => {
      const problem = checkFile(file);
      if (problem) problems.push(problem);
      else items.push({ key: nextKey(), file, title: titleFromFilename(file.name), status: "ready", progress: 0 });
    });
    setQueue((current) => [...current, ...items].slice(0, 25));
    setError(problems[0] ?? null);
  }

  function addPages(list: FileList | null) {
    if (!list) return;
    const images = Array.from(list).filter((file) => file.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name));
    if (images.length === 0) {
      setError("Choose photos of the pages (JPG or PNG).");
      return;
    }
    setError(null);
    setPages((current) => [
      ...current,
      ...images.map((file) => ({ key: nextKey(), file, url: URL.createObjectURL(file) })),
    ].slice(0, 40));
  }

  function movePage(index: number, delta: number) {
    setPages((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function removePage(key: string) {
    setPages((current) => {
      const page = current.find((item) => item.key === key);
      if (page) URL.revokeObjectURL(page.url);
      return current.filter((item) => item.key !== key);
    });
  }

  function payload(extra: { title: string; page_count?: number }) {
    return {
      title: extra.title.trim(),
      folder_id: folderId ? Number(folderId) : null,
      event_id: eventId ? Number(eventId) : null,
      academic_year: year || null,
      document_date: documentDate || null,
      tags: parseTags(tags),
      visibility,
      page_count: extra.page_count ?? null,
    };
  }

  async function uploadQueue() {
    const pending = queue.filter((item) => item.status === "ready" || item.status === "error");
    if (pending.length === 0) {
      setError("Add at least one file.");
      return;
    }
    const total = pending.reduce((sum, item) => sum + item.file.size, 0);
    if (total > remaining) {
      setError(`Not enough club storage left (${formatBytes(remaining)} free). Empty the trash or remove old files.`);
      return;
    }

    setBusy(true);
    setError(null);
    let failed = 0;

    for (const item of pending) {
      setQueue((current) => current.map((q) => (q.key === item.key ? { ...q, status: "uploading", progress: 0, error: undefined } : q)));
      try {
        const res = await documentApi.upload(token, clubId, item.file, payload({ title: item.title }), {
          onProgress: (fraction) =>
            setQueue((current) => current.map((q) => (q.key === item.key ? { ...q, progress: fraction } : q))),
        });
        setQueue((current) => current.map((q) => (q.key === item.key ? { ...q, status: "done", progress: 1 } : q)));
        onUploaded(res.data, res.meta?.usage);
      } catch (err) {
        failed += 1;
        const message = firstError(err) || "Upload failed. Try again.";
        setQueue((current) => current.map((q) => (q.key === item.key ? { ...q, status: "error", error: message } : q)));
      }
    }

    setBusy(false);
    if (failed === 0) {
      onClose();
    } else {
      setError(`${failed} file${failed === 1 ? "" : "s"} could not be uploaded. Fix the issue and press Upload again to retry.`);
    }
  }

  async function uploadScan() {
    if (pages.length === 0) {
      setError("Take a photo of at least one page.");
      return;
    }
    if (!scanTitle.trim()) {
      setError("Give the scan a name, e.g. “Permission letter — TechFest”.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      setStatus("Preparing PDF…");
      const pdf = await imagesToPdf(
        pages.map((page) => page.file),
        scanTitle,
        { enhance, onProgress: (done, total) => setStatus(`Preparing page ${done} of ${total}…`) },
      );
      if (pdf.size > maxBytes) {
        throw new Error(`The PDF is ${formatBytes(pdf.size)}, over the ${formatBytes(maxBytes)} limit. Split it into two scans.`);
      }
      if (pdf.size > remaining) {
        throw new Error(`Not enough club storage left (${formatBytes(remaining)} free).`);
      }

      const res = await documentApi.upload(token, clubId, pdf, payload({ title: scanTitle, page_count: pages.length }), {
        onProgress: (fraction) => setStatus(`Uploading… ${Math.round(fraction * 100)}%`),
      });
      onUploaded(res.data, res.meta?.usage);
      setBusy(false);
      onClose();
    } catch (err) {
      setBusy(false);
      setStatus(null);
      setError(firstError(err) || "Could not save the scan. Try again.");
    }
  }

  const isScan = mode === "scan";
  const readyCount = queue.filter((item) => item.status !== "done").length;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      busy={busy}
      wide
      title={isScan ? "Scan a paper document" : "Upload documents"}
      subtitle={
        isScan
          ? "Photograph each page. We'll combine them into one PDF."
          : `PDF, images, Word, Excel, PowerPoint, TXT or CSV · up to ${formatBytes(maxBytes)} each`
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-muted">{status ?? (meta ? `${formatBytes(remaining)} free` : "")}</p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            {isScan ? (
              <Button onClick={uploadScan} loading={busy} disabled={pages.length === 0}>
                Save scan{pages.length ? ` (${pages.length} page${pages.length === 1 ? "" : "s"})` : ""}
              </Button>
            ) : (
              <Button onClick={uploadQueue} loading={busy} disabled={readyCount === 0}>
                Upload{readyCount ? ` ${readyCount} file${readyCount === 1 ? "" : "s"}` : ""}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="grid gap-5 px-4 pb-5 sm:px-6">
        <Toast message={error} tone="danger" autoHideMs={false} />

        {isScan ? (
          <section className="grid gap-3">
            <input
              ref={cameraInput}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                addPages(e.target.files);
                e.target.value = "";
              }}
            />
            <input
              ref={photosInput}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                addPages(e.target.files);
                e.target.value = "";
              }}
            />

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => cameraInput.current?.click()}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-primary/40 bg-primary-soft/50 px-3 py-5 text-sm font-bold text-primary transition hover:bg-primary-soft disabled:opacity-50"
              >
                <IconCamera size={22} />
                {pages.length ? "Add next page" : "Take photo of page 1"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => photosInput.current?.click()}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-line bg-white px-3 py-5 text-sm font-semibold text-muted transition hover:bg-canvas disabled:opacity-50"
              >
                <IconImage size={22} />
                Choose existing photos
              </button>
            </div>

            {pages.length > 0 ? (
              <ol className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {pages.map((page, index) => (
                  <li key={page.key} className="relative overflow-hidden rounded-xl border border-line bg-canvas">
                    <img src={page.url} alt={`Page ${index + 1}`} className="aspect-[3/4] w-full object-cover" />
                    <span className="absolute left-1.5 top-1.5 rounded-md bg-ink/80 px-1.5 py-0.5 text-[11px] font-bold text-white">
                      {index + 1}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove page ${index + 1}`}
                      disabled={busy}
                      onClick={() => removePage(page.key)}
                      className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-danger shadow"
                    >
                      <IconClose size={13} />
                    </button>
                    <div className="absolute inset-x-0 bottom-0 flex justify-between bg-white/90 px-1 py-0.5">
                      <button
                        type="button"
                        disabled={busy || index === 0}
                        onClick={() => movePage(index, -1)}
                        className="px-2 text-sm font-bold text-ink disabled:opacity-25"
                        aria-label="Move page earlier"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        disabled={busy || index === pages.length - 1}
                        onClick={() => movePage(index, 1)}
                        className="px-2 text-sm font-bold text-ink disabled:opacity-25"
                        aria-label="Move page later"
                      >
                        →
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-[13px] leading-relaxed text-muted">
                Tip: place the page on a dark, flat surface in good light and fill the frame. Tap “Add next page” for multi-page documents.
              </p>
            )}

            <Field label="Document name" required>
              <Input
                value={scanTitle}
                maxLength={160}
                onChange={(e) => setScanTitle(e.target.value)}
                placeholder="Permission letter — TechFest 2026"
              />
            </Field>
            <CheckRow checked={enhance} onChange={setEnhance}>
              Make text sharper (boost contrast)
            </CheckRow>
          </section>
        ) : (
          <section className="grid gap-3">
            <input
              ref={fileInput}
              type="file"
              multiple
              accept={(meta?.limits.allowed_extensions ?? []).map((ext) => `.${ext}`).join(",") || undefined}
              className="hidden"
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInput.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                addFiles(e.dataTransfer.files);
              }}
              className={cn(
                "flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed px-4 py-7 text-sm transition disabled:opacity-50",
                dragOver ? "border-primary bg-primary-soft text-primary" : "border-line bg-white text-muted hover:bg-canvas",
              )}
            >
              <IconUpload size={22} />
              <span className="font-bold text-ink">Choose files or drag them here</span>
              <span className="text-[13px]">You can add several at once</span>
            </button>

            {queue.length > 0 ? (
              <ul className="grid gap-2">
                {queue.map((item) => (
                  <li key={item.key} className="rounded-xl border border-line bg-white p-3">
                    <div className="flex items-center gap-2">
                      <Input
                        aria-label="Document name"
                        value={item.title}
                        maxLength={160}
                        disabled={busy || item.status === "done"}
                        onChange={(e) =>
                          setQueue((current) => current.map((q) => (q.key === item.key ? { ...q, title: e.target.value } : q)))
                        }
                        className="h-9 flex-1"
                      />
                      {item.status === "done" ? (
                        <span className="text-[13px] font-bold text-emerald-700">Saved</span>
                      ) : (
                        <button
                          type="button"
                          aria-label="Remove file"
                          disabled={busy}
                          onClick={() => setQueue((current) => current.filter((q) => q.key !== item.key))}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-danger disabled:opacity-40"
                        >
                          <IconClose size={14} />
                        </button>
                      )}
                    </div>
                    <p className="mt-1.5 truncate text-[12px] text-muted">
                      {item.file.name} · {formatBytes(item.file.size)}
                    </p>
                    {item.status === "uploading" ? (
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-canvas">
                        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.round(item.progress * 100)}%` }} />
                      </div>
                    ) : null}
                    {item.status === "error" && item.error ? (
                      <p className="mt-1.5 text-[12px] font-semibold text-danger">{item.error}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        )}

        <section className="grid gap-3 rounded-2xl border border-line bg-canvas/60 p-4">
          <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-muted">Details (help others find it)</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Folder">
              <Select value={folderId} onChange={(e) => setFolderId(e.target.value)} disabled={busy}>
                <option value="">Unfiled</option>
                {(meta?.folders ?? []).map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Academic year">
              <Select value={year} onChange={(e) => setYear(e.target.value)} disabled={busy}>
                <option value="">Not set</option>
                {yearOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Date on the document" hint="Optional">
              <Input type="date" value={documentDate} onChange={(e) => setDocumentDate(e.target.value)} disabled={busy} />
            </Field>
            <Field label="Related event" hint="Optional">
              <Select value={eventId} onChange={(e) => setEventId(e.target.value)} disabled={busy}>
                <option value="">None</option>
                {(meta?.events ?? []).map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.title}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Tags" hint="Comma separated, e.g. finance, techfest, signed">
            <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="finance, techfest" disabled={busy} />
          </Field>
          <Field label="Who can see this">
            <Select value={visibility} onChange={(e) => setVisibility(e.target.value as VaultVisibility)} disabled={busy}>
              <option value="members">All club members</option>
              <option value="admins">Admins only (bank details, ID proofs…)</option>
            </Select>
          </Field>
        </section>
      </div>
    </Sheet>
  );
}
