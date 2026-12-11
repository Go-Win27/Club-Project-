"use client";

import { FormEvent, useMemo, useState } from "react";
import { firstError, meApi, type ProfileCertificate, type UserProfilePayload } from "@/lib/api";
import { Button, CheckRow, EmptyState, Field, Input, SearchInput, Tabs } from "@/components/ui";
import { IconCertificates, IconPlus } from "@/components/icons";
import { ProfileCertificateCard } from "@/components/profile/ProfileCertificateCard";

type FilterId = "all" | "campus" | "added";

function matchesQuery(certificate: ProfileCertificate, query: string) {
  if (!query) return true;
  const haystack = [certificate.title, certificate.issuer, certificate.serial].filter(Boolean).join(" ").toLowerCase();
  return haystack.includes(query);
}

export function MeCertificates({
  token,
  certificates,
  onUpdated,
  onError,
  onMessage,
}: {
  token: string;
  certificates: ProfileCertificate[];
  onUpdated: (profile: UserProfilePayload) => void;
  onError: (message: string | null) => void;
  onMessage: (message: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterId>("all");
  const [form, setForm] = useState({
    title: "",
    issuer: "",
    issued_on: "",
    credential_url: "",
    is_public: true,
  });

  const campusCount = certificates.filter((item) => item.source === "platform").length;
  const addedCount = certificates.filter((item) => item.source === "external").length;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return certificates.filter((certificate) => {
      if (filter === "campus" && certificate.source !== "platform") return false;
      if (filter === "added" && certificate.source !== "external") return false;
      return matchesQuery(certificate, q);
    });
  }, [certificates, filter, query]);

  function resetForm() {
    setForm({ title: "", issuer: "", issued_on: "", credential_url: "", is_public: true });
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onError(null);
    const file = (e.currentTarget.elements.namedItem("file") as HTMLInputElement | null)?.files?.[0];
    if (!form.credential_url.trim() && !file) {
      onError("Add a certificate link or upload a PDF or image.");
      return;
    }

    const fd = new FormData();
    fd.append("title", form.title.trim());
    fd.append("issuer", form.issuer.trim());
    fd.append("issued_on", form.issued_on);
    fd.append("credential_url", normalizeUrl(form.credential_url));
    fd.append("is_public", form.is_public ? "1" : "0");
    if (file) {
      if (file.size > 8 * 1024 * 1024) {
        onError("Keep certificate files under 8 MB.");
        return;
      }
      fd.append("file", file);
    }

    setBusy(true);
    try {
      const res = await meApi.addCredential(token, fd);
      onUpdated(res.data);
      onMessage("Certificate added.");
      resetForm();
      setOpen(false);
    } catch (err) {
      onError(firstError(err));
    } finally {
      setBusy(false);
    }
  }

  async function togglePublic(cert: ProfileCertificate) {
    if (!cert.credential_id) return;
    setBusy(true);
    onError(null);
    try {
      const res = await meApi.updateCredential(token, cert.credential_id, { is_public: !cert.is_public });
      onUpdated(res.data);
      onMessage(cert.is_public ? "Hidden from public profile." : "Shown on public profile.");
    } catch (err) {
      onError(firstError(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(cert: ProfileCertificate) {
    if (!cert.credential_id) return;
    if (!window.confirm("Remove this certificate from your profile?")) return;
    setBusy(true);
    onError(null);
    try {
      const res = await meApi.deleteCredential(token, cert.credential_id);
      onUpdated(res.data);
      onMessage("Certificate removed.");
    } catch (err) {
      onError(firstError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">
            {certificates.length
              ? `${certificates.length} certificate${certificates.length === 1 ? "" : "s"}`
              : "Your certificates"}
          </p>
          <p className="mt-0.5 text-sm text-muted">
            Campus-issued certificates appear automatically with a verified badge. You can also add one yourself.
          </p>
        </div>
        <Button type="button" size="sm" onClick={() => setOpen((value) => !value)}>
          <IconPlus size={14} />
          Add certificate
        </Button>
      </div>

      {open ? (
        <form onSubmit={save} className="surface-panel grid gap-4 p-5 sm:p-6">
          <div>
            <h3 className="text-[15px] font-bold tracking-tight text-ink">Add a certificate</h3>
            <p className="mt-0.5 text-sm text-muted">Need a public link or a PDF / image — one is enough.</p>
          </div>
          <Field label="Title" required>
            <Input
              required
              placeholder="Google Cloud Career Practitioner"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Issuer">
              <Input
                placeholder="Coursera, AWS, your college…"
                value={form.issuer}
                onChange={(e) => setForm({ ...form, issuer: e.target.value })}
              />
            </Field>
            <Field label="Issued on">
              <Input type="date" value={form.issued_on} onChange={(e) => setForm({ ...form, issued_on: e.target.value })} />
            </Field>
          </div>
          <Field label="Certificate link" hint="Public verification or share URL">
            <Input
              type="url"
              inputMode="url"
              placeholder="https://"
              value={form.credential_url}
              onChange={(e) => setForm({ ...form, credential_url: e.target.value })}
            />
          </Field>
          <Field label="PDF or image" hint="PDF, JPG, or PNG up to 8 MB">
            <input
              name="file"
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp"
              className="field-input"
            />
          </Field>
          <CheckRow checked={form.is_public} onChange={(is_public) => setForm({ ...form, is_public })}>
            Show on my public profile
          </CheckRow>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>
              Save certificate
            </Button>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      {certificates.length > 0 ? (
        <div className="cu-toolbar">
          <Tabs
            variant="bare"
            className="min-w-0 flex-1"
            value={filter}
            onChange={(id) => setFilter(id as FilterId)}
            items={[
              { id: "all", label: "All", count: certificates.length },
              { id: "campus", label: "Campus", count: campusCount },
              { id: "added", label: "Added", count: addedCount },
            ]}
          />
          {certificates.length > 4 ? (
            <SearchInput
              className="cu-search w-full sm:w-56 sm:shrink-0"
              placeholder="Search certificates"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          ) : null}
        </div>
      ) : null}

      {certificates.length === 0 && !open ? (
        <EmptyState
          icon={<IconCertificates size={18} />}
          title="No certificates yet"
          body="Certificates from SkillCrunch Campus events show up here automatically. You can also add one with a link or file."
          action="Add certificate"
          onAction={() => setOpen(true)}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<IconCertificates size={18} />}
          title="No matching certificates"
          body="Try another filter, or search by title, issuer, or serial."
          action="Clear filters"
          onAction={() => {
            setFilter("all");
            setQuery("");
          }}
        />
      ) : (
        <div className="grid gap-3">
          {visible.map((certificate) => (
            <ProfileCertificateCard
              key={certificate.id}
              certificate={certificate}
              manage={
                certificate.source === "external"
                  ? {
                      busy,
                      onTogglePublic: () => void togglePublic(certificate),
                      onDelete: () => void remove(certificate),
                    }
                  : undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

function normalizeUrl(value: string) {
  const raw = value.trim();
  if (!raw) return "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return raw;
  return `https://${raw}`;
}
