"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { eventApi, firstError, templateApi, type IssuedCertificate, type Template } from "@/lib/api";
import { useEventWorkspace } from "@/components/events/EventWorkspace";
import { useAuthStore } from "@/store/auth";
import { Badge, Button, EmptyState, Field, Panel, SearchInput, Select, Skeleton, StatCard, Toast } from "@/components/ui";
import { IssuedCertificateList } from "@/components/certificates/IssuedCertificateCard";
import { CertificateDocument } from "@/components/certificates/CertificateDocument";
import { ScaledDocPreview, PREVIEW_PAGES } from "@/components/templates/ScaledDocPreview";
import { IconCertificates, IconQr, IconSettings, IconTemplates } from "@/components/icons";
import { eventPath, eventSetupPath } from "@/lib/event-nav";
import { applyMergeTags, sampleVars } from "@/lib/templates";
import { sitePaths } from "@/lib/site";

const TRIGGER_COPY: Record<string, { label: string; hint: string }> = {
  manual: { label: "Manual", hint: "Issue from this page after people check in." },
  on_checkin: { label: "On check-in", hint: "Sent automatically when someone scans in." },
  on_event_end: { label: "Event end", hint: "Sent automatically after the event closes." },
};

export default function EventCertificatesPage() {
  const { id } = useParams<{ id: string }>();
  const { event, setEvent } = useEventWorkspace();
  const { token, club } = useAuthStore();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [templateId, setTemplateId] = useState("");
  const [rows, setRows] = useState<IssuedCertificate[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !club) return;
    const [templateRes, certRes] = await Promise.all([
      templateApi.list(token, club.id, "certificate"),
      eventApi.eventCertificates(token, club.id, Number(id)),
    ]);
    setTemplates(templateRes.data);
    setRows(certRes.data);
    setTemplateId((current) => {
      if (current) return current;
      const preferred = event?.certificate_template_id ?? templateRes.data[0]?.id;
      return preferred ? String(preferred) : "";
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, id, event?.certificate_template_id]);

  useEffect(() => {
    if (!token || !club) return;
    let cancelled = false;
    load()
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, load]);

  useEffect(() => {
    if (templateId || !event?.certificate_template_id) return;
    setTemplateId(String(event.certificate_template_id));
  }, [event?.certificate_template_id, templateId]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), 2800);
    return () => window.clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(null), 5000);
    return () => window.clearTimeout(timer);
  }, [error]);

  const checkedIn = event?.checked_in_count ?? 0;
  const issued = rows.length;
  const remaining = Math.max(0, checkedIn - issued);
  const enabled = Boolean(event?.certificates_enabled);
  const trigger = event?.certificate_trigger ?? "manual";
  const triggerCopy = TRIGGER_COPY[trigger] ?? TRIGGER_COPY.manual;

  const selectedTemplate = useMemo(
    () => templates.find((item) => String(item.id) === templateId) ?? templates[0] ?? null,
    [templates, templateId],
  );

  const previewSponsors = (event?.sponsors ?? []).filter((s) => s.show_on_certificate);

  const previewVars = useMemo(() => {
    const base = sampleVars(club);
    const sponsorNames = previewSponsors.map((s) => s.name).filter(Boolean);
    return {
      ...base,
      event_name: event?.title || base.event_name,
      club_name: club?.name || base.club_name,
      college_name: club?.college_name || base.college_name,
      venue: event?.venue || base.venue,
      venue_clause: event?.venue ? ` at ${event.venue}` : "",
      starts_at: event?.starts_at
        ? new Date(event.starts_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
        : base.starts_at,
      date_clause: event?.starts_at
        ? ` on ${new Date(event.starts_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`
        : "",
      sponsor_names: sponsorNames.join(", ") || base.sponsor_names,
      sponsors_line: sponsorNames.length
        ? `Proudly supported by ${sponsorNames.length === 1 ? sponsorNames[0] : `${sponsorNames.slice(0, -1).join(", ")} & ${sponsorNames.at(-1)}`}.`
        : "",
    } as Record<string, string>;
  }, [club, event, previewSponsors]);

  const previewTitle = applyMergeTags(selectedTemplate?.subject || "Certificate of Participation", previewVars);
  const previewBody = applyMergeTags(selectedTemplate?.body_html || "", previewVars);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => {
      const haystack = [row.participant_name, row.serial, row.title].filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(q);
    });
  }, [rows, query]);

  async function saveTemplate(nextId: string) {
    if (!token || !club || !event) return;
    setTemplateId(nextId);
    if (!nextId) return;
    setSaving(true);
    setError(null);
    try {
      const res = await eventApi.update(token, club.id, event.id, { certificate_template_id: Number(nextId) });
      setEvent(res.data);
    } catch (err) {
      setError(firstError(err));
    } finally {
      setSaving(false);
    }
  }

  async function issue() {
    if (!token || !club) return;
    setError(null);
    setIssuing(true);
    try {
      const res = await eventApi.issueCertificates(token, club.id, Number(id), templateId ? Number(templateId) : undefined);
      const count = res.data.issued;
      setMessage(count ? `${count} certificate${count === 1 ? "" : "s"} issued.` : "Everyone already has a certificate.");
      await load();
    } catch (err) {
      setError(firstError(err));
    } finally {
      setIssuing(false);
    }
  }

  return (
    <main className="animate-rise page-main page-stack">
      <Toast message={error} tone="danger" />
      <Toast message={message} />

      {loading && rows.length === 0 ? (
        <div className="page-stack">
          <Skeleton className="h-48" />
          <div className="grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-[6.75rem]" />
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(18rem,0.95fr)] xl:items-start">
            <Panel
              title="Distribution"
              subtitle={enabled ? triggerCopy.hint : "Turn certificates on in setup to send them automatically or from here."}
              action={<Badge tone={enabled ? "success" : "muted"}>{enabled ? "Enabled" : "Off"}</Badge>}
            >
              <div className="grid gap-4">
                <Field label="Template" hint={saving ? "Saving…" : templates.length ? "Used for new certificates." : undefined}>
                  {templates.length ? (
                    <Select value={templateId} onChange={(e) => void saveTemplate(e.target.value)} disabled={saving}>
                      {templates.map((template) => (
                        <option key={template.id} value={template.id}>
                          {template.name}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm text-muted">No certificate templates yet.</p>
                      <Button href={sitePaths.templates} variant="secondary" size="sm">
                        Create template
                      </Button>
                    </div>
                  )}
                </Field>
                <div className="flex flex-wrap items-center gap-2">
                  <Button onClick={() => void issue()} disabled={issuing}>
                    {issuing ? "Issuing…" : remaining > 0 ? `Issue ${remaining} remaining` : "Issue for checked-in attendees"}
                  </Button>
                  <Button href={eventSetupPath(id, "rewards")} variant="ghost" size="sm">
                    <IconSettings size={14} />
                    Setup
                  </Button>
                  <Button href={sitePaths.templates} variant="ghost" size="sm">
                    <IconTemplates size={14} />
                    Edit design
                  </Button>
                </div>
                <p className="text-[13px] text-muted">
                  Trigger: <span className="font-semibold text-ink">{triggerCopy.label}</span>
                  {remaining === 0 && checkedIn > 0 ? " · Everyone who checked in already has one." : null}
                  {checkedIn === 0 ? " · Check people in first, then issue." : null}
                  {previewSponsors.length ? ` · ${previewSponsors.length} sponsor${previewSponsors.length === 1 ? "" : "s"} on certificate` : null}
                </p>
              </div>
            </Panel>

            <Panel title="Live preview" subtitle="Exact certificate output, scaled to fit" bodyClassName="bg-[#eef0f7] p-3">
              <ScaledDocPreview
                naturalWidth={PREVIEW_PAGES.certificate.width}
                naturalHeight={PREVIEW_PAGES.certificate.height}
                frameClassName="tpl-preview-paper is-cert"
              >
                <CertificateDocument
                  club={club}
                  title={previewTitle}
                  bodyHtml={previewBody || undefined}
                  participantName={previewVars.participant_name}
                  eventName={previewVars.event_name}
                  issuedAt={previewVars.starts_at || null}
                  serial="CERT-2026-PREVIEW"
                  verifyLabel="Verify on SkillCrunch Campus"
                  sponsors={previewSponsors}
                  showSponsors={previewSponsors.length > 0}
                  landscape
                />
              </ScaledDocPreview>
            </Panel>
          </div>

          <section className="grid gap-3 sm:grid-cols-3">
            <StatCard label="Issued" value={issued} caption="Certificates created for this event" />
            <StatCard
              label="Checked in"
              value={checkedIn}
              caption={remaining ? `${remaining} still need a certificate` : issued ? "Everyone issued" : "Check people in first"}
              href={eventPath(id, "/check-in")}
            />
            <StatCard
              label="Remaining"
              value={remaining}
              caption={enabled ? triggerCopy.label : "Certificates are off"}
              emphasize={remaining > 0}
            />
          </section>

          {rows.length === 0 ? (
            <EmptyState
              icon={<IconCertificates size={18} />}
              title="No certificates issued"
              body={
                checkedIn === 0
                  ? "Check attendees in first. Then issue from here, or let the trigger send them automatically."
                  : "Checked-in attendees are ready. Issue now, or wait for the automatic trigger."
              }
              action={checkedIn === 0 ? "Open check-in" : remaining > 0 ? "Issue now" : undefined}
              href={checkedIn === 0 ? eventPath(id, "/check-in") : undefined}
              onAction={checkedIn > 0 && remaining > 0 ? () => void issue() : undefined}
            />
          ) : (
            <>
              <div className="cu-toolbar">
                <p className="px-2 text-[13px] font-semibold text-muted sm:px-3">
                  {filtered.length === rows.length
                    ? `${rows.length} issued`
                    : `${filtered.length} of ${rows.length}`}
                </p>
                <SearchInput
                  className="cu-search w-full sm:ml-auto sm:w-72"
                  placeholder="Search name or serial"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              {filtered.length === 0 ? (
                <EmptyState
                  icon={<IconQr size={18} />}
                  title="No matching certificates"
                  body="Try another name or serial."
                  action="Clear search"
                  onAction={() => setQuery("")}
                />
              ) : (
                <IssuedCertificateList certificates={filtered} showEvent={false} />
              )}
            </>
          )}
        </>
      )}
    </main>
  );
}
