"use client";

import { useEffect, useMemo, useState } from "react";
import { documentApi, firstError, type VaultDocument, type VaultMeta, type VaultVisibility } from "@/lib/api";
import { Button, Field, Input, Select, Sheet, Textarea, Toast } from "@/components/ui";
import { academicYearOptions } from "./vault-format";

export function EditDocumentSheet({
  doc,
  onClose,
  token,
  clubId,
  meta,
  onSaved,
}: {
  doc: VaultDocument | null;
  onClose: () => void;
  token: string;
  clubId: number;
  meta: VaultMeta | null;
  onSaved: (doc: VaultDocument) => void;
}) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    folder_id: "",
    event_id: "",
    academic_year: "",
    document_date: "",
    tags: "",
    visibility: "members" as VaultVisibility,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const yearOptions = useMemo(() => academicYearOptions(meta?.years ?? []), [meta]);

  useEffect(() => {
    if (!doc) return;
    setError(null);
    setForm({
      title: doc.title,
      description: doc.description ?? "",
      folder_id: doc.folder ? String(doc.folder.id) : "",
      event_id: doc.event ? String(doc.event.id) : "",
      academic_year: doc.academic_year ?? "",
      document_date: doc.document_date ?? "",
      tags: doc.tags.join(", "),
      visibility: doc.visibility,
    });
  }, [doc]);

  async function save() {
    if (!doc) return;
    if (!form.title.trim()) {
      setError("Give the document a name.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await documentApi.update(token, clubId, doc.id, {
        title: form.title.trim(),
        description: form.description.trim() || null,
        folder_id: form.folder_id ? Number(form.folder_id) : null,
        event_id: form.event_id ? Number(form.event_id) : null,
        academic_year: form.academic_year || null,
        document_date: form.document_date || null,
        tags: form.tags
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
        visibility: form.visibility,
      });
      onSaved(res.data);
      onClose();
    } catch (err) {
      setError(firstError(err) || "Could not save changes.");
    } finally {
      setSaving(false);
    }
  }

  // Keep events that were deleted from the list selectable while editing.
  const events = meta?.events ?? [];
  const missingEvent = doc?.event && !events.some((event) => event.id === doc.event?.id) ? doc.event : null;

  return (
    <Sheet
      open={doc != null}
      onClose={onClose}
      busy={saving}
      title="Edit document details"
      subtitle={doc?.original_name}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} loading={saving}>
            Save changes
          </Button>
        </div>
      }
    >
      <div className="grid gap-4 px-4 pb-5 sm:px-6">
        <Toast message={error} tone="danger" autoHideMs={false} />
        <Field label="Name" required>
          <Input value={form.title} maxLength={160} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="Notes" hint="Optional — what is this, who signed it, where is the original kept?">
          <Textarea
            value={form.description}
            maxLength={2000}
            className="min-h-24"
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Folder">
            <Select value={form.folder_id} onChange={(e) => setForm({ ...form, folder_id: e.target.value })}>
              <option value="">Unfiled</option>
              {(meta?.folders ?? []).map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Academic year">
            <Select value={form.academic_year} onChange={(e) => setForm({ ...form, academic_year: e.target.value })}>
              <option value="">Not set</option>
              {yearOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Date on the document">
            <Input type="date" value={form.document_date} onChange={(e) => setForm({ ...form, document_date: e.target.value })} />
          </Field>
          <Field label="Related event">
            <Select value={form.event_id} onChange={(e) => setForm({ ...form, event_id: e.target.value })}>
              <option value="">None</option>
              {missingEvent ? <option value={missingEvent.id}>{missingEvent.title}</option> : null}
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Tags" hint="Comma separated">
          <Input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
        </Field>
        <Field label="Who can see this">
          <Select value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value as VaultVisibility })}>
            <option value="members">All club members</option>
            <option value="admins">Admins only</option>
          </Select>
        </Field>
      </div>
    </Sheet>
  );
}

export function FolderSheet({
  open,
  initialName,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initialName: string;
  onClose: () => void;
  onSubmit: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const renaming = initialName !== "";

  useEffect(() => {
    if (open) {
      setName(initialName);
      setError(null);
    }
  }, [open, initialName]);

  async function submit() {
    if (!name.trim()) {
      setError("Enter a folder name.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(name.trim());
      onClose();
    } catch (err) {
      setError(firstError(err) || "Could not save the folder.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      busy={saving}
      title={renaming ? "Rename folder" : "New folder"}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            {renaming ? "Rename" : "Create folder"}
          </Button>
        </div>
      }
    >
      <form
        className="grid gap-3 px-4 pb-5 sm:px-6"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Toast message={error} tone="danger" autoHideMs={false} />
        <Field label="Folder name">
          <Input autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="TechFest 2026" />
        </Field>
      </form>
    </Sheet>
  );
}
