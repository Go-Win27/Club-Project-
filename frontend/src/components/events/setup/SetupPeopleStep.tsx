"use client";

import { useState } from "react";
import { eventApi, firstError, type EventItem, type EventPerson } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { Avatar, Badge, Button, Field, Input, Panel, Toast } from "@/components/ui";
import { SetupChoiceCards, SetupEmpty, SetupRemove } from "@/components/events/setup/setup-ui";

const KINDS = [
  { id: "speaker", label: "Speaker", hint: "On stage" },
  { id: "guest", label: "Guest", hint: "Featured" },
  { id: "judge", label: "Judge", hint: "Scoring" },
  { id: "guest_of_honour", label: "Guest of honour", hint: "Chief guest" },
] as const;

export function SetupPeopleStep({
  event,
  onChange,
}: {
  event: EventItem;
  onChange: (event: EventItem) => void;
}) {
  const { token, club } = useAuthStore();
  const [form, setForm] = useState({ kind: "speaker", name: "", designation: "", organization: "", email: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const people = event.people ?? [];

  async function add() {
    if (!token || !club || !form.name.trim()) {
      setError("Add a name.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await eventApi.savePerson(token, club.id, event.id, {
        kind: form.kind,
        name: form.name.trim(),
        designation: form.designation || null,
        organization: form.organization || null,
        email: form.email || null,
        is_public: true,
      });
      onChange({ ...event, people: [...people, res.data] });
      setForm({ kind: form.kind, name: "", designation: "", organization: "", email: "" });
    } catch (err) {
      setError(firstError(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(person: EventPerson) {
    if (!token || !club) return;
    await eventApi.destroyPerson(token, club.id, event.id, person.id);
    onChange({ ...event, people: people.filter((item) => item.id !== person.id) });
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <Panel title="Add a person" subtitle="Shown on the public page. We’ll email them on launch if you add an address.">
        <div className="grid gap-3">
          <SetupChoiceCards
            value={form.kind}
            onChange={(id) => setForm({ ...form, kind: id })}
            columns={4}
            options={KINDS.map((kind) => ({ id: kind.id, label: kind.label, hint: kind.hint }))}
          />
          <Field label="Name" required>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Full name"
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Role / designation" required={false}>
              <Input
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                placeholder="Keynote, mentor…"
              />
            </Field>
            <Field label="Organization" required={false}>
              <Input
                value={form.organization}
                onChange={(e) => setForm({ ...form, organization: e.target.value })}
                placeholder="College or company"
              />
            </Field>
          </div>
          <Field label="Email" required={false} hint="Invite goes out on launch.">
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="name@college.edu"
            />
          </Field>
          <Toast message={error} tone="danger" />
          <div className="flex justify-end">
            <Button type="button" size="sm" disabled={busy || !form.name.trim()} onClick={() => void add()}>
              {busy ? "Adding…" : "Add person"}
            </Button>
          </div>
        </div>
      </Panel>
      <Panel title="On the public page" subtitle="Speakers, guests, and judges" count={people.length}>
        {people.length ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {people.map((person) => (
              <div key={person.id} className="flex items-start gap-2.5 rounded-xl border border-line p-2.5">
                <Avatar name={person.name} src={person.photo_url} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-ink">{person.name}</p>
                  <Badge className="mt-1">{KINDS.find((k) => k.id === person.kind)?.label ?? person.kind}</Badge>
                  <p className="mt-1 truncate text-[12px] text-muted">
                    {[person.designation, person.organization].filter(Boolean).join(" · ") || person.email || "—"}
                  </p>
                </div>
                <SetupRemove onClick={() => void remove(person)} />
              </div>
            ))}
          </div>
        ) : (
          <SetupEmpty title="No one yet" body="Skip if this event doesn’t have guests on stage." />
        )}
      </Panel>
    </div>
  );
}
