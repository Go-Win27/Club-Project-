"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { eventApi, firstError, type EventSponsor } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { resolveMediaUrl } from "@/lib/media";
import { Badge, Button, EmptyState, Field, Input, Select, Toast } from "@/components/ui";

const TIERS = [
  { id: "title", label: "Title sponsor" },
  { id: "gold", label: "Gold" },
  { id: "silver", label: "Silver" },
  { id: "bronze", label: "Bronze" },
  { id: "partner", label: "Partner" },
  { id: "media", label: "Media partner" },
  { id: "in_kind", label: "In-kind" },
];

const emptyForm = {
  name: "",
  tier: "partner",
  website: "",
  contact_name: "",
  contact_email: "",
  blurb: "",
  show_on_certificate: true,
  show_on_public: true,
};

export default function EventSponsorsPage() {
  const { id } = useParams<{ id: string }>();
  const { token, club } = useAuthStore();
  const [sponsors, setSponsors] = useState<EventSponsor[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [logo, setLogo] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!token || !club) return;
    const res = await eventApi.sponsors(token, club.id, Number(id));
    setSponsors(res.data);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, id]);

  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  async function create(e: FormEvent) {
    e.preventDefault();
    if (!token || !club) return;
    setError(null);
    setSaving(true);
    try {
      const payload = new FormData();
      payload.append("name", form.name);
      payload.append("tier", form.tier);
      if (form.website) payload.append("website", form.website);
      if (form.contact_name) payload.append("contact_name", form.contact_name);
      if (form.contact_email) payload.append("contact_email", form.contact_email);
      if (form.blurb) payload.append("blurb", form.blurb);
      payload.append("show_on_certificate", form.show_on_certificate ? "1" : "0");
      payload.append("show_on_public", form.show_on_public ? "1" : "0");
      if (logo) payload.append("logo", logo);

      await eventApi.saveSponsor(token, club.id, Number(id), payload);
      setForm(emptyForm);
      setLogo(null);
      setMessage("Sponsor added. Logos with “show on certificate” appear on issued certificates.");
      await load();
    } catch (err) {
      setError(firstError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="animate-rise page-main">
      <div className="mb-4">
        <h1 className="text-lg font-extrabold tracking-tight text-ink">Sponsors & partners</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Add brands that support this event. Toggle certificate placement so logos appear on participation and merit certificates.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
        <form onSubmit={create} className="surface-panel grid gap-3 p-3">
          <h2 className="text-sm font-extrabold text-ink">Add sponsor</h2>
          <Field label="Organisation">
            <Input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Acme Corp"
            />
          </Field>
          <Field label="Tier">
            <Select value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value })}>
              {TIERS.map((tier) => (
                <option key={tier.id} value={tier.id}>
                  {tier.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Website">
            <Input
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              placeholder="https://"
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Contact name">
              <Input
                value={form.contact_name}
                onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
                placeholder="Priya Shah"
              />
            </Field>
            <Field label="Contact email">
              <Input
                type="email"
                value={form.contact_email}
                onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                placeholder="partnerships@acme.com"
              />
            </Field>
          </div>
          <Field label="Logo">
            <Input type="file" accept="image/*" onChange={(e) => setLogo(e.target.files?.[0] ?? null)} />
          </Field>
          <Field label="Short blurb">
            <Input
              value={form.blurb}
              onChange={(e) => setForm({ ...form, blurb: e.target.value })}
              placeholder="Optional note for internal use"
            />
          </Field>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={form.show_on_certificate}
              onChange={(e) => setForm({ ...form, show_on_certificate: e.target.checked })}
            />
            Show on certificates
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={form.show_on_public}
              onChange={(e) => setForm({ ...form, show_on_public: e.target.checked })}
            />
            Show on public event page
          </label>
          <Button type="submit" loading={saving} disabled={saving}>
            {saving ? "Saving…" : "Save sponsor"}
          </Button>
          <Toast message={error} tone="danger" />
          <Toast message={message} />
        </form>

        <div className="space-y-3">
          {sponsors.length === 0 ? (
            <EmptyState
              title="No sponsors yet"
              body="Add partners here, then use sponsor letter templates under Templates → Letters for outreach and thank-yous."
            />
          ) : (
            sponsors.map((sponsor) => {
              const logoSrc = resolveMediaUrl(sponsor.logo_url);
              return (
                <div key={sponsor.id} className="surface-panel flex items-start justify-between gap-3 p-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-2 ring-1 ring-line">
                      {logoSrc ? (
                         
                        <img src={logoSrc} alt="" className="h-full w-full object-contain p-1" />
                      ) : (
                        <span className="text-sm font-extrabold text-primary">{sponsor.name[0]}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-ink">{sponsor.name}</p>
                      <p className="mt-0.5 text-xs text-muted">{sponsor.tier_label || sponsor.tier}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {sponsor.show_on_certificate ? <Badge>Certificate</Badge> : null}
                        {sponsor.show_on_public ? <Badge>Public</Badge> : null}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="shrink-0 text-xs font-bold text-danger"
                    onClick={async () => {
                      if (!token || !club) return;
                      if (!confirm(`Remove ${sponsor.name}?`)) return;
                      try {
                        await eventApi.destroySponsor(token, club.id, Number(id), sponsor.id);
                        setMessage(`${sponsor.name} removed.`);
                        await load();
                      } catch (err) {
                        setError(firstError(err));
                      }
                    }}
                  >
                    Remove
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </main>
  );
}
