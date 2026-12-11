"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { eventApi, firstError, type EventPerson } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import {
  Avatar,
  Badge,
  Button,
  CheckRow,
  EmptyState,
  Field,
  Input,
  SearchInput,
  Sheet,
  Skeleton,
  StatCard,
  Tabs,
  Textarea,
  Toast,
} from "@/components/ui";
import { IconMembers, IconPlus } from "@/components/icons";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import { emptyPersonSocials, PERSON_SOCIAL_KEYS, type PersonSocialKey } from "@/lib/socials";

const KINDS = [
  { id: "speaker", label: "Speaker", hint: "Talks, panels, and workshops." },
  { id: "guest", label: "Guest", hint: "Invited guests on the event page." },
  { id: "judge", label: "Judge", hint: "Hackathon or contest judging." },
  { id: "guest_of_honour", label: "Guest of honour", hint: "Chief guest or keynote." },
] as const;

type KindId = (typeof KINDS)[number]["id"] | "all";

function kindLabel(kind: string) {
  return KINDS.find((item) => item.id === kind)?.label ?? kind.replaceAll("_", " ");
}

function kindTone(kind: string): "primary" | "muted" | "warning" | "success" {
  if (kind === "speaker") return "primary";
  if (kind === "judge") return "warning";
  if (kind === "guest_of_honour") return "success";
  return "muted";
}

export default function EventPeoplePage() {
  const { id } = useParams<{ id: string }>();
  const { token, club } = useAuthStore();
  const [people, setPeople] = useState<EventPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<EventPerson | null>(null);
  const [error] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<KindId>("all");
  const [form, setForm] = useState({
    kind: "speaker",
    name: "",
    designation: "",
    organization: "",
    email: "",
    session_title: "",
    bio: "",
    is_public: true,
  });
  const [socials, setSocials] = useState(emptyPersonSocials());
  const [showSocials, setShowSocials] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);

  const load = useCallback(async () => {
    if (!token || !club) return;
    const res = await eventApi.people(token, club.id, Number(id));
    setPeople(res.data);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, id]);

  useEffect(() => {
    if (!token || !club) return;
    load()
      .catch(() => undefined)
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, load]);

  const counts = useMemo(() => {
    const next = { all: people.length, speaker: 0, guest: 0, judge: 0, guest_of_honour: 0 };
    for (const person of people) {
      if (person.kind in next) next[person.kind as keyof typeof next] += 1;
    }
    return next;
  }, [people]);

  const displayed = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people.filter((person) => {
      if (tab !== "all" && person.kind !== tab) return false;
      if (!q) return true;
      return `${person.name} ${person.designation ?? ""} ${person.organization ?? ""} ${person.session_title ?? ""} ${person.email ?? ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [people, query, tab]);

  function start(person?: EventPerson) {
    setEditing(person ?? null);
    setPhoto(null);
    setFormError(null);
    setConfirmRemove(false);
    setForm({
      kind: person?.kind ?? "speaker",
      name: person?.name ?? "",
      designation: person?.designation ?? "",
      organization: person?.organization ?? "",
      email: person?.email ?? "",
      session_title: person?.session_title ?? "",
      bio: person?.bio ?? "",
      is_public: person?.is_public ?? true,
    });
    const next = emptyPersonSocials();
    for (const key of PERSON_SOCIAL_KEYS) {
      next[key.id] = person?.socials?.[key.id] ?? "";
    }
    setSocials(next);
    setShowSocials(PERSON_SOCIAL_KEYS.some((key) => Boolean(next[key.id].trim())));
    setOpen(true);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!token || !club) return;
    setFormError(null);
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([key, value]) => fd.append(key, String(value)));
      (Object.keys(socials) as PersonSocialKey[]).forEach((key) => fd.append(`socials[${key}]`, socials[key]));
      if (photo) fd.append("photo", photo);
      await eventApi.savePerson(token, club.id, Number(id), fd, editing?.id);
      setOpen(false);
      setSuccess(editing ? "Person updated." : "Person added.");
      load();
    } catch (err) {
      setFormError(firstError(err));
    } finally {
      setSaving(false);
    }
  }

  async function removePerson() {
    if (!token || !club || !editing) return;
    setFormError(null);
    try {
      await eventApi.destroyPerson(token, club.id, Number(id), editing.id);
      setOpen(false);
      setSuccess("Person removed.");
      load();
    } catch (err) {
      setFormError(firstError(err));
    }
  }

  return (
    <main className="animate-rise page-main page-stack">
      <Toast message={error} tone="danger" />
      <Toast message={success} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-muted">
          Speakers, guests, and judges shown on the public event page. Add an email to invite them when the event goes live.
        </p>
        <Button size="sm" onClick={() => start()}>
          <IconPlus size={14} />
          Add person
        </Button>
      </div>

      {loading && people.length === 0 ? (
        <div className="page-stack">
          <div className="grid gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-[5.75rem] rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-40 rounded-xl" />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {KINDS.map((kind) => (
              <StatCard
                key={kind.id}
                label={kind.label}
                value={counts[kind.id]}
                caption={kind.hint}
                active={tab === kind.id}
                onClick={() => setTab(tab === kind.id ? "all" : kind.id)}
              />
            ))}
          </div>

          <div className="cu-toolbar">
            <Tabs
              variant="bare"
              className="min-w-0 flex-1"
              value={tab}
              onChange={(next) => setTab(next as KindId)}
              items={[
                { id: "all", label: "All", count: counts.all },
                ...KINDS.map((kind) => ({ id: kind.id, label: kind.label, count: counts[kind.id] })),
              ]}
            />
            <SearchInput
              className="cu-search w-full sm:w-56 sm:shrink-0"
              placeholder="Search people"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {displayed.length === 0 ? (
            <EmptyState
              icon={<IconMembers size={18} />}
              title={people.length === 0 ? "No speakers or guests yet" : "No matching people"}
              body={
                people.length === 0
                  ? "Add speakers, guests, and judges. Public people appear on the event page. An email sends them an invitation when the event goes live."
                  : "Try another role tab or search."
              }
              action={people.length === 0 ? "Add person" : undefined}
              onAction={people.length === 0 ? () => start() : undefined}
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {displayed.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => start(person)}
                  className="surface-panel card-hover flex gap-3.5 p-4 text-left"
                >
                  <Avatar src={person.photo_url} name={person.name} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-ink">{person.name}</p>
                      <Badge tone={kindTone(person.kind)}>{kindLabel(person.kind)}</Badge>
                    </div>
                    <p className="mt-0.5 truncate text-[13px] text-muted">
                      {[person.designation, person.organization].filter(Boolean).join(" · ") || "No title yet"}
                    </p>
                    {person.session_title ? (
                      <p className="mt-1.5 truncate text-[13px] font-semibold text-ink">{person.session_title}</p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {!person.is_public ? <Badge tone="muted">Hidden</Badge> : null}
                      {person.email ? (
                        <Badge tone={person.invited_at ? "success" : "primary"}>
                          {person.invited_at ? "Invite sent" : "Will email when live"}
                        </Badge>
                      ) : (
                        <Badge tone="muted">No email</Badge>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      <Sheet
        open={open}
        onClose={() => {
          if (!saving) setOpen(false);
        }}
        busy={saving}
        title={editing ? editing.name : "Add person"}
        subtitle={
          editing
            ? editing.invited_at
              ? `Invitation sent ${formatDate(editing.invited_at)}.`
              : "Shown on the public event page if public. We'll email them when this event goes live."
            : "Add a speaker, guest, or judge. An email sends them the event page when you go live."
        }
        wide
        tall
        footer={
          confirmRemove ? (
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" disabled={saving} onClick={() => setConfirmRemove(false)}>
                Keep person
              </Button>
              <Button variant="danger" className="flex-1" disabled={saving} onClick={removePerson}>
                Remove
              </Button>
            </div>
          ) : (
            <div className="flex gap-2">
              {editing ? (
                <Button variant="danger" disabled={saving} onClick={() => setConfirmRemove(true)}>
                  Remove
                </Button>
              ) : null}
              <Button variant="secondary" className="flex-1 sm:flex-none" disabled={saving} onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button className="flex-1" form="person-form" type="submit" disabled={saving || !form.name.trim()}>
                {saving ? "Saving..." : editing ? "Save" : "Add person"}
              </Button>
            </div>
          )
        }
      >
        <form id="person-form" onSubmit={save} className="grid gap-5">
          <Toast message={formError} tone="danger" autoHideMs={false} />
          {confirmRemove ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-3 text-[13px] leading-relaxed font-medium text-danger">
              Remove {editing?.name} from this event? They will disappear from the public page.
            </div>
          ) : null}

          <PersonPhotoPicker
            name={form.name || editing?.name || "Photo"}
            existingUrl={editing?.photo_url}
            file={photo}
            onChange={setPhoto}
          />

          <div>
            <p className="field-label">Role</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {KINDS.map((kind) => {
                const active = form.kind === kind.id;
                return (
                  <button
                    key={kind.id}
                    type="button"
                    onClick={() => setForm({ ...form, kind: kind.id })}
                    className={cn(
                      "rounded-2xl border px-3.5 py-3 text-left transition",
                      active
                        ? "border-primary/40 bg-primary-soft text-primary shadow-[var(--shadow-sm)]"
                        : "border-line bg-white text-ink hover:border-primary/25",
                    )}
                  >
                    <span className="block text-sm font-extrabold">{kind.label}</span>
                    <span className={cn("mt-1 block text-[12px] leading-snug", active ? "text-primary/80" : "text-muted")}>
                      {kind.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">Details</p>
            <Field label="Name">
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Dr. Asha Rao"
              />
            </Field>
            <Field label="Email" hint="We'll send the event details and public link when the event goes live.">
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="asha@example.com"
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Title">
                <Input
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  placeholder="Professor"
                />
              </Field>
              <Field label="Organization">
                <Input
                  value={form.organization}
                  onChange={(e) => setForm({ ...form, organization: e.target.value })}
                  placeholder="NIT Trichy"
                />
              </Field>
            </div>
            <Field label="Session title" hint="Optional talk or workshop name.">
              <Input
                value={form.session_title}
                onChange={(e) => setForm({ ...form, session_title: e.target.value })}
                placeholder="Opening keynote"
              />
            </Field>
            <Field label="Bio">
              <Textarea
                className="min-h-24"
                value={form.bio}
                onChange={(e) => setForm({ ...form, bio: e.target.value })}
                placeholder="A short intro for the public event page."
              />
            </Field>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">Socials (optional)</p>
              {showSocials ? (
                <>
                  <p className="mt-1 text-[12px] text-muted">Handles or full URLs. Shown on the public event page. Skip any you don&apos;t have.</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {PERSON_SOCIAL_KEYS.map((item) => (
                      <Field key={item.id} label={item.label}>
                        <Input
                          value={socials[item.id]}
                          onChange={(e) => setSocials({ ...socials, [item.id]: e.target.value })}
                          placeholder={item.id === "website" ? "https://" : `@${item.id}`}
                        />
                      </Field>
                    ))}
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowSocials(true)}
                  className="mt-2 flex w-full items-center justify-between gap-3 rounded-2xl border border-dashed border-line bg-canvas/70 px-3.5 py-3 text-left transition hover:border-primary/35 hover:bg-primary-soft/30"
                >
                  <span>
                    <span className="block text-sm font-bold text-ink">Add socials</span>
                    <span className="mt-0.5 block text-[13px] text-muted">Optional · shown on the public event page</span>
                  </span>
                  <span className="btn-secondary btn-primary-sm pointer-events-none shrink-0">Add</span>
                </button>
              )}
            </div>
            <div className="rounded-2xl border border-line bg-canvas/50 px-3.5 py-3">
              <CheckRow checked={form.is_public} onChange={(is_public) => setForm({ ...form, is_public })}>
                Show on the public event page
              </CheckRow>
            </div>
          </div>
        </form>
      </Sheet>
    </main>
  );
}

function PersonPhotoPicker({
  name,
  existingUrl,
  file,
  onChange,
}: {
  name: string;
  existingUrl?: string | null;
  file: File | null;
  onChange: (file: File | null) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div>
      <p className="field-label">Photo</p>
      <label className="flex cursor-pointer items-center gap-3.5 rounded-2xl border border-dashed border-line bg-canvas/70 px-3.5 py-3 text-left transition hover:border-primary/35 hover:bg-primary-soft/30">
        <Avatar src={preview || existingUrl} name={name} size="lg" className="h-14 w-14 text-base" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-ink">
            {file ? "Photo selected" : existingUrl ? "Replace photo" : "Add a photo"}
          </span>
          <span className="mt-0.5 block truncate text-[13px] text-muted">
            {file ? file.name : "JPG or PNG · optional"}
          </span>
        </span>
        <span className="btn-secondary btn-primary-sm pointer-events-none shrink-0">Choose</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(e) => {
            onChange(e.target.files?.[0] ?? null);
            e.target.value = "";
          }}
        />
      </label>
      {file ? (
        <button
          type="button"
          className="mt-2 text-[12px] font-bold text-muted hover:text-danger"
          onClick={() => onChange(null)}
        >
          Clear
        </button>
      ) : null}
    </div>
  );
}
