"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  documentApi,
  firstError,
  isAbortError,
  vaultFileUrl,
  type VaultDocument,
  type VaultFolder,
  type VaultMeta,
  type VaultQuery,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { Badge, Button, EmptyState, SearchInput, Select, Skeleton, Toast } from "@/components/ui";
import {
  IconCamera,
  IconDocuments,
  IconDownload,
  IconEye,
  IconFolder,
  IconLock,
  IconPlus,
  IconRestore,
  IconSettings,
  IconTrash,
  IconUpload,
} from "@/components/icons";
import { UploadSheet, type UploadMode } from "./UploadSheet";
import { EditDocumentSheet, FolderSheet } from "./DocumentSheets";
import { KIND_STYLES, formatBytes, kindLabel } from "./vault-format";

const ALL = "all";
const UNFILED = "unfiled";
const TRASH = "trash";

/**
 * Club document vault — shared by Club OS (/dashboard/documents) and the
 * member area (/me?tab=documents). The API decides what each person may do;
 * this component just reflects `meta.abilities` and per-document `can_edit`.
 */
export function DocumentVault({ token, clubId }: { token: string; clubId: number }) {
  const [folder, setFolder] = useState<string>(ALL);
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [year, setYear] = useState("");
  const [type, setType] = useState<VaultQuery["type"]>("");
  const [eventId, setEventId] = useState("");
  const [tag, setTag] = useState("");

  const [docs, setDocs] = useState<VaultDocument[]>([]);
  const [meta, setMeta] = useState<VaultMeta | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [upload, setUpload] = useState<{ open: boolean; mode: UploadMode }>({ open: false, mode: "files" });
  const uploadedSinceOpen = useRef(0);
  const [editing, setEditing] = useState<VaultDocument | null>(null);
  const [folderSheet, setFolderSheet] = useState<{ open: boolean; folder: VaultFolder | null }>({ open: false, folder: null });

  const inTrash = folder === TRASH;
  const manage = meta?.abilities.manage ?? false;

  // Debounce typing in the search box.
  useEffect(() => {
    const timer = window.setTimeout(() => setQ(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const query = useMemo<VaultQuery>(
    () => ({
      folder: inTrash ? undefined : folder,
      trash: inTrash,
      q,
      year,
      type,
      event_id: eventId,
      tag,
    }),
    [folder, inTrash, q, year, type, eventId, tag],
  );

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    documentApi
      .list(token, clubId, { ...query, page: 1 }, controller.signal)
      .then((res) => {
        setDocs(res.data);
        setMeta(res.meta);
        setPage(1);
        setError(null);
      })
      .catch((err) => {
        if (!isAbortError(err)) setError(firstError(err) || null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [token, clubId, query, reloadKey]);

  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  async function loadMore() {
    if (!meta || page >= meta.pagination.last_page) return;
    setLoadingMore(true);
    try {
      const res = await documentApi.list(token, clubId, { ...query, page: page + 1 });
      setDocs((current) => [...current, ...res.data.filter((doc) => !current.some((c) => c.id === doc.id))]);
      setMeta(res.meta);
      setPage(page + 1);
    } catch (err) {
      setError(firstError(err) || null);
    } finally {
      setLoadingMore(false);
    }
  }

  async function openDocument(doc: VaultDocument, mode: "view" | "download") {
    // Office files can't render in a browser tab — always download them.
    const download = mode === "download" || (doc.kind !== "pdf" && doc.kind !== "image");
    // Open the tab synchronously (inside the click) so mobile popup blockers allow it.
    const tab = download ? null : window.open("", "_blank");
    if (tab) tab.opener = null;
    try {
      const res = await documentApi.link(token, clubId, doc.id);
      const url = vaultFileUrl(download ? res.data.download_path : res.data.view_path);
      if (download) {
        const a = document.createElement("a");
        a.href = url;
        a.rel = "noopener";
        document.body.appendChild(a);
        a.click();
        a.remove();
      } else if (tab) {
        tab.location.replace(url);
      } else {
        window.location.assign(url);
      }
    } catch (err) {
      tab?.close();
      setError(firstError(err) || "Could not open the file.");
    }
  }

  async function act(doc: VaultDocument, run: () => Promise<unknown>, done: string) {
    setBusyId(doc.id);
    setError(null);
    try {
      await run();
      setMessage(done);
      refresh();
    } catch (err) {
      setError(firstError(err) || "Something went wrong.");
    } finally {
      setBusyId(null);
    }
  }

  function trashDoc(doc: VaultDocument) {
    void act(doc, () => documentApi.trash(token, clubId, doc.id), `“${doc.title}” moved to trash.`);
  }

  function restoreDoc(doc: VaultDocument) {
    void act(doc, () => documentApi.restore(token, clubId, doc.id), `“${doc.title}” restored.`);
  }

  function purgeDoc(doc: VaultDocument) {
    if (!window.confirm(`Delete “${doc.title}” forever? This cannot be undone.`)) return;
    void act(doc, () => documentApi.purge(token, clubId, doc.id), "Deleted permanently.");
  }

  async function deleteFolder(target: VaultFolder) {
    const note = target.count > 0 ? ` Its ${target.count} file${target.count === 1 ? "" : "s"} will move to Unfiled.` : "";
    if (!window.confirm(`Delete the folder “${target.name}”?${note}`)) return;
    try {
      await documentApi.deleteFolder(token, clubId, target.id);
      setFolder(ALL);
      setMessage("Folder deleted.");
      refresh();
    } catch (err) {
      setError(firstError(err) || "Could not delete the folder.");
    }
  }

  function openUpload(mode: UploadMode) {
    uploadedSinceOpen.current = 0;
    setUpload({ open: true, mode });
  }

  function closeUpload() {
    setUpload((current) => ({ ...current, open: false }));
    if (uploadedSinceOpen.current > 0) {
      const n = uploadedSinceOpen.current;
      setMessage(`${n} document${n === 1 ? "" : "s"} saved.`);
      refresh();
    }
  }

  const folders = meta?.folders ?? [];
  const selectedFolder = /^\d+$/.test(folder) ? folders.find((f) => String(f.id) === folder) ?? null : null;
  const hasFilters = Boolean(q || year || type || eventId || tag);
  const usage = meta?.usage;
  const usedPct = usage ? Math.min(100, Math.round((usage.used_bytes / usage.quota_bytes) * 100)) : 0;
  const total = meta?.pagination.total ?? docs.length;

  function clearFilters() {
    setSearch("");
    setQ("");
    setYear("");
    setType("");
    setEventId("");
    setTag("");
  }

  return (
    <div className="page-stack min-w-0">
      <Toast message={error} tone="danger" />
      <Toast message={message} />

      <section className="surface-panel grid gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-[12rem] flex-1">
            <p className="text-[13px] font-semibold text-ink">
              {usage ? `${formatBytes(usage.used_bytes)} of ${formatBytes(usage.quota_bytes)} used` : "Club storage"}
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-canvas" role="progressbar" aria-valuenow={usedPct} aria-valuemin={0} aria-valuemax={100}>
              <div
                className={cn("h-full rounded-full transition-all", usedPct >= 90 ? "bg-danger" : usedPct >= 75 ? "bg-warning" : "bg-primary")}
                style={{ width: `${usedPct}%` }}
              />
            </div>
            <p className="mt-1.5 text-[12px] text-muted">Private to club members. Files in trash count until they are deleted.</p>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <Button className="flex-1 sm:flex-none" onClick={() => openUpload("scan")} disabled={!meta}>
              <IconCamera size={15} />
              Scan paper
            </Button>
            <Button className="flex-1 sm:flex-none" variant="secondary" onClick={() => openUpload("files")} disabled={!meta}>
              <IconUpload size={15} />
              Upload files
            </Button>
          </div>
        </div>
      </section>

      {/* Folder tabs — horizontally scrollable on phones. */}
      <nav aria-label="Folders" className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
          <FolderChip active={folder === ALL} onClick={() => setFolder(ALL)} label="All documents" count={meta?.counts.all} />
          {folders.map((f) => (
            <FolderChip key={f.id} active={folder === String(f.id)} onClick={() => setFolder(String(f.id))} label={f.name} count={f.count} icon />
          ))}
          {(meta?.counts.unfiled ?? 0) > 0 || folder === UNFILED ? (
            <FolderChip active={folder === UNFILED} onClick={() => setFolder(UNFILED)} label="Unfiled" count={meta?.counts.unfiled} />
          ) : null}
          <FolderChip active={inTrash} onClick={() => setFolder(TRASH)} label="Trash" count={meta?.counts.trash} />
          {manage ? (
            <button type="button" className="chip" onClick={() => setFolderSheet({ open: true, folder: null })}>
              <IconPlus size={13} />
              New folder
            </button>
          ) : null}
        </div>
      </nav>

      {selectedFolder && manage ? (
        <div className="-mt-1 flex flex-wrap items-center gap-2 text-[13px]">
          <span className="font-semibold text-muted">Folder:</span>
          <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setFolderSheet({ open: true, folder: selectedFolder })}>
            Rename
          </button>
          <span className="text-line">·</span>
          <button type="button" className="font-semibold text-danger hover:underline" onClick={() => void deleteFolder(selectedFolder)}>
            Delete folder
          </button>
        </div>
      ) : null}

      {inTrash ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-900">
          Files in trash are deleted forever after {meta?.limits.trash_days ?? 30} days.{" "}
          {manage ? "You can restore them or delete them now." : "You can restore files you uploaded."}
        </p>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_9.5rem_9rem_minmax(0,12rem)]">
        <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, notes or tag" aria-label="Search documents" />
        <Select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Academic year">
          <option value="">All years</option>
          {(meta?.years ?? []).map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </Select>
        <Select value={type ?? ""} onChange={(e) => setType(e.target.value as VaultQuery["type"])} aria-label="File type">
          <option value="">All types</option>
          <option value="pdf">PDFs</option>
          <option value="image">Images</option>
          <option value="office">Word / Excel / other</option>
        </Select>
        <Select value={eventId} onChange={(e) => setEventId(e.target.value)} aria-label="Event">
          <option value="">All events</option>
          {(meta?.events ?? []).map((event) => (
            <option key={event.id} value={event.id}>
              {event.title}
            </option>
          ))}
        </Select>
      </div>

      {tag || (meta?.tags.length ?? 0) > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {(meta?.tags ?? []).slice(0, 12).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTag(tag === t ? "" : t)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[12px] font-semibold transition",
                tag === t ? "border-primary bg-primary-soft text-primary" : "border-line bg-white text-muted hover:text-ink",
              )}
            >
              #{t}
            </button>
          ))}
          {hasFilters ? (
            <button type="button" onClick={clearFilters} className="ml-1 text-[12px] font-semibold text-primary hover:underline">
              Clear filters
            </button>
          ) : null}
        </div>
      ) : null}

      {loading && docs.length === 0 ? (
        <div className="grid gap-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[4.5rem]" />
          ))}
        </div>
      ) : docs.length === 0 ? (
        <EmptyState
          icon={inTrash ? <IconTrash size={18} /> : <IconDocuments size={18} />}
          title={inTrash ? "Trash is empty" : hasFilters ? "No documents match" : "No documents here yet"}
          body={
            inTrash
              ? "Deleted files stay here for a while so mistakes can be undone."
              : hasFilters
                ? "Try a different search or clear the filters."
                : "Scan a paper document with your phone or upload a file. Everything stays private to your club."
          }
          action={inTrash ? undefined : hasFilters ? "Clear filters" : "Scan paper"}
          onAction={inTrash ? undefined : hasFilters ? clearFilters : () => openUpload("scan")}
        />
      ) : (
        <section className={cn("surface-panel overflow-hidden", loading && "opacity-60")}>
          <header className="flex items-center justify-between border-b border-line/80 px-4 py-3 sm:px-5">
            <p className="text-[13px] font-semibold text-muted">
              {total} document{total === 1 ? "" : "s"}
            </p>
          </header>
          <ul>
            {docs.map((doc) => (
              <DocumentRow
                key={doc.id}
                doc={doc}
                inTrash={inTrash}
                manage={manage}
                busy={busyId === doc.id}
                onOpen={() => void openDocument(doc, "view")}
                onDownload={() => void openDocument(doc, "download")}
                onEdit={() => setEditing(doc)}
                onTrash={() => trashDoc(doc)}
                onRestore={() => restoreDoc(doc)}
                onPurge={() => purgeDoc(doc)}
                onTag={(t) => setTag(t)}
              />
            ))}
          </ul>
          {meta && page < meta.pagination.last_page ? (
            <div className="border-t border-line/80 p-3 text-center">
              <Button variant="secondary" size="sm" onClick={loadMore} loading={loadingMore}>
                Load more
              </Button>
            </div>
          ) : null}
        </section>
      )}

      <UploadSheet
        open={upload.open}
        mode={upload.mode}
        onClose={closeUpload}
        token={token}
        clubId={clubId}
        meta={meta}
        defaultFolderId={selectedFolder?.id ?? null}
        onUploaded={(_doc, nextUsage) => {
          uploadedSinceOpen.current += 1;
          if (nextUsage) setMeta((current) => (current ? { ...current, usage: nextUsage } : current));
        }}
      />

      <EditDocumentSheet
        doc={editing}
        onClose={() => setEditing(null)}
        token={token}
        clubId={clubId}
        meta={meta}
        onSaved={() => {
          setMessage("Changes saved.");
          refresh();
        }}
      />

      <FolderSheet
        open={folderSheet.open}
        initialName={folderSheet.folder?.name ?? ""}
        onClose={() => setFolderSheet({ open: false, folder: null })}
        onSubmit={async (name) => {
          if (folderSheet.folder) {
            await documentApi.renameFolder(token, clubId, folderSheet.folder.id, name);
            setMessage("Folder renamed.");
          } else {
            const res = await documentApi.createFolder(token, clubId, name);
            setFolder(String(res.data.id));
            setMessage("Folder created.");
          }
          refresh();
        }}
      />
    </div>
  );
}

function FolderChip({
  active,
  onClick,
  label,
  count,
  icon = false,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count?: number;
  icon?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} className={cn("chip whitespace-nowrap", active && "chip-on")} aria-pressed={active}>
      {icon ? <IconFolder size={13} /> : null}
      {label}
      {count != null ? <span className="tabular-nums opacity-70">{count}</span> : null}
    </button>
  );
}

function IconAction({
  label,
  onClick,
  disabled,
  tone = "muted",
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: "muted" | "danger" | "primary";
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex h-9 w-9 items-center justify-center rounded-full transition disabled:pointer-events-none disabled:opacity-40",
        tone === "danger" && "text-danger hover:bg-red-50",
        tone === "primary" && "text-primary hover:bg-primary-soft",
        tone === "muted" && "text-muted hover:bg-canvas hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

function DocumentRow({
  doc,
  inTrash,
  manage,
  busy,
  onOpen,
  onDownload,
  onEdit,
  onTrash,
  onRestore,
  onPurge,
  onTag,
}: {
  doc: VaultDocument;
  inTrash: boolean;
  manage: boolean;
  busy: boolean;
  onOpen: () => void;
  onDownload: () => void;
  onEdit: () => void;
  onTrash: () => void;
  onRestore: () => void;
  onPurge: () => void;
  onTag: (tag: string) => void;
}) {
  const details = [
    doc.folder?.name ?? "Unfiled",
    doc.academic_year,
    doc.document_date ? formatDate(doc.document_date) : null,
    formatBytes(doc.size_bytes),
    doc.page_count ? `${doc.page_count} page${doc.page_count === 1 ? "" : "s"}` : null,
  ].filter(Boolean);

  return (
    <li className={cn("flex flex-wrap items-start gap-x-3 gap-y-1 border-b border-line/70 px-4 py-3.5 last:border-0 sm:flex-nowrap sm:px-5", busy && "opacity-60")}>
      <button
        type="button"
        onClick={inTrash ? undefined : onOpen}
        disabled={inTrash}
        className={cn("mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold", KIND_STYLES[doc.kind])}
        aria-label={`Open ${doc.title}`}
      >
        {kindLabel(doc.kind, doc.extension)}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {inTrash ? (
            <span className="truncate text-[15px] font-bold text-ink">{doc.title}</span>
          ) : (
            <button type="button" onClick={onOpen} className="truncate text-left text-[15px] font-bold text-ink hover:text-primary">
              {doc.title}
            </button>
          )}
          {doc.visibility === "admins" ? (
            <Badge tone="warning" className="gap-1 normal-case">
              <IconLock size={11} />
              Admins only
            </Badge>
          ) : null}
        </div>
        <p className="mt-0.5 text-[12.5px] text-muted">{details.join(" · ")}</p>
        <p className="mt-0.5 text-[12px] text-muted">
          {inTrash
            ? `Deleted ${formatDate(doc.deleted_at)} · removed forever ${formatDate(doc.purges_at)}`
            : `Added by ${doc.uploaded_by?.name ?? "a former member"} · ${formatDate(doc.created_at)}`}
        </p>
        {doc.description && !inTrash ? <p className="mt-1 line-clamp-2 text-[13px] text-ink/80">{doc.description}</p> : null}
        {doc.tags.length > 0 || doc.event ? (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {doc.event ? <Badge tone="primary" className="normal-case">{doc.event.title}</Badge> : null}
            {doc.tags.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onTag(t)}
                className="rounded-md bg-canvas px-1.5 py-0.5 text-[11px] font-semibold text-muted hover:text-ink"
              >
                #{t}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Phones: actions get their own line under the text so titles are not squeezed. */}
      <div className="-ml-2 flex basis-full gap-0.5 pl-14 sm:ml-0 sm:basis-auto sm:shrink-0 sm:justify-end sm:pl-0">
        {inTrash ? (
          <>
            {doc.can_edit ? (
              <IconAction label="Restore" tone="primary" onClick={onRestore} disabled={busy}>
                <IconRestore size={17} />
              </IconAction>
            ) : null}
            {manage ? (
              <IconAction label="Delete forever" tone="danger" onClick={onPurge} disabled={busy}>
                <IconTrash size={17} />
              </IconAction>
            ) : null}
          </>
        ) : (
          <>
            {doc.kind === "pdf" || doc.kind === "image" ? (
              <IconAction label="Open" onClick={onOpen} disabled={busy}>
                <IconEye size={17} />
              </IconAction>
            ) : null}
            <IconAction label="Download" onClick={onDownload} disabled={busy}>
              <IconDownload size={17} />
            </IconAction>
            {doc.can_edit ? (
              <>
                <IconAction label="Edit details" onClick={onEdit} disabled={busy}>
                  <IconSettings size={17} />
                </IconAction>
                <IconAction label="Move to trash" tone="danger" onClick={onTrash} disabled={busy}>
                  <IconTrash size={17} />
                </IconAction>
              </>
            ) : null}
          </>
        )}
      </div>
    </li>
  );
}
