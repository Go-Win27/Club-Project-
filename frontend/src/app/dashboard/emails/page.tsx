"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  campaignApi,
  eventApi,
  firstError,
  templateApi,
  type Campaign,
  type EmailTheme,
  type EventItem,
  type Template,
} from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { sitePaths } from "@/lib/site";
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
  Toast,
  Sheet,
  statusTone,
} from "@/components/ui";
import { IconEmails, IconPlus } from "@/components/icons";
import { EmailEditor } from "@/components/emails/EmailEditor";
import { EmailPreview } from "@/components/emails/EmailPreview";
import {
  compileEmailHtml,
  emptyEmailTheme,
  hasEmailTheme,
  normalizeEmailTheme,
  previewVars,
} from "@/lib/email-theme";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/cn";

type TabId = "templates" | "sent";

function templateGroup(template: Template) {
  return template.theme?.group || (template.is_default ? "Library" : "Custom");
}

export default function EmailsPage() {
  const { token, club, hasPermission } = useAuthStore();
  const canManageTemplates = hasPermission("templates.manage");
  const [tab, setTab] = useState<TabId>("templates");
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [demoEmail, setDemoEmail] = useState("");
  const [eventId, setEventId] = useState("");

  const [editing, setEditing] = useState<Template | null>(null);
  const [editName, setEditName] = useState("");
  const [editSubject, setEditSubject] = useState("");
  const [editTheme, setEditTheme] = useState<EmailTheme>(emptyEmailTheme());
  const [editHtml, setEditHtml] = useState("");
  const [editMode, setEditMode] = useState<"visual" | "html">("visual");
  const [editError, setEditError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [confirmDeleteTemplate, setConfirmDeleteTemplate] = useState(false);
  const [resettingTemplate, setResettingTemplate] = useState(false);

  const selected = templates.find((row) => row.id === selectedId) ?? templates[0] ?? null;
  const selectedEvent = events.find((event) => String(event.id) === eventId) ?? null;
  const vars = useMemo(() => previewVars(club, selectedEvent), [club, selectedEvent]);
  const previewTheme = selected?.theme && hasEmailTheme(selected.theme) ? normalizeEmailTheme(selected.theme) : null;
  const previewHtml = previewTheme
    ? compileEmailHtml(previewTheme)
    : (selected?.body_html ?? "");

  const load = useCallback(async () => {
    if (!token || !club) return;
    setError(null);
    // Load independently so a missing secondary permission (e.g. events.view)
    // does not blank the whole Emails module.
    const [campaignRes, eventRes, templateRes] = await Promise.allSettled([
      campaignApi.list(token, club.id),
      eventApi.list(token, club.id),
      templateApi.list(token, club.id, "email"),
    ]);

    if (campaignRes.status === "fulfilled") setCampaigns(campaignRes.value.data);

    if (eventRes.status === "fulfilled") setEvents(eventRes.value.data);

    if (templateRes.status === "fulfilled") {
      setTemplates(templateRes.value.data);
      return templateRes.value.data;
    }

    const failed =
      (templateRes.status === "rejected" && templateRes.reason) ||
      (campaignRes.status === "rejected" && campaignRes.reason) ||
      (eventRes.status === "rejected" && eventRes.reason);
    if (failed) throw failed;
    return [];
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id]);

  useEffect(() => {
    if (!token || !club) return;
    load()
      .then((rows) => {
        if (!rows?.length) return;
        setSelectedId((current) => {
          if (current != null && rows.some((row) => row.id === current)) return current;
          const preferred = rows.find((row) => row.key === "email.registration_confirmed") ?? rows[0];
          return preferred.id;
        });
      })
      .catch((err) => setError(firstError(err)))
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, load]);

  // Re-fetch when returning to the tab so seed upgrades (CTA copy, etc.) show up.
  useEffect(() => {
    if (!token || !club) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void load().catch(() => undefined);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [token, club?.id, load]);

  function openTemplate(template: Template | null) {
    setEditError(null);
    setConfirmDeleteTemplate(false);
    setCreating(!template);
    setEditing(template);
    setEditName(template?.name ?? "");
    setEditSubject(template?.subject ?? "");
    setEditHtml(template?.body_html ?? "");
    if (template?.theme) {
      setEditTheme(normalizeEmailTheme(template.theme));
      setEditMode("visual");
    } else if (!template) {
      setEditTheme({
        ...emptyEmailTheme(),
        eyebrow: "A note from",
        heading: "{{club_name}}",
        intro: "Hi {{participant_name}},",
        body: "Share the news in a couple of short paragraphs.",
        cta_label: "Open club page",
        cta_url: "{{club_url}}",
      });
      setEditMode("visual");
    } else {
      setEditTheme(emptyEmailTheme());
      setEditMode("html");
    }
  }

  async function sendDemo(e: FormEvent) {
    e.preventDefault();
    if (!token || !club || !selected) return;
    const email = demoEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Enter a valid email address.");
      return;
    }
    setError(null);
    setSending(true);
    try {
      await campaignApi.demo(token, club.id, {
        to_email: email,
        template_id: selected.id,
        event_id: eventId ? Number(eventId) : null,
      });
      setMessage(`Demo email sent to ${email}.`);
      await load();
    } catch (err) {
      setError(firstError(err));
    } finally {
      setSending(false);
    }
  }

  async function saveTemplate(e?: FormEvent) {
    e?.preventDefault();
    if (!token || !club || !canManageTemplates) return;
    if (!editName.trim()) {
      setEditError("Give the template a name.");
      return;
    }
    setEditError(null);
    setSavingTemplate(true);
    try {
      const payload = {
        type: "email" as const,
        name: editName.trim(),
        subject: editSubject,
        theme: editMode === "visual" ? editTheme : editing?.theme ?? null,
        body_html: editMode === "visual" ? compileEmailHtml(editTheme) : editHtml,
      };
      const res = editing
        ? await templateApi.update(token, club.id, editing.id, payload)
        : await templateApi.save(token, club.id, payload);
      setMessage(editing ? "Template updated." : "Template created.");
      setEditing(null);
      setCreating(false);
      const rows = await load();
      setSelectedId(res.data.id);
      if (!rows?.some((row) => row.id === res.data.id)) {
        setSelectedId(res.data.id);
      }
    } catch (err) {
      setEditError(firstError(err));
    } finally {
      setSavingTemplate(false);
    }
  }

  const grouped = useMemo(() => {
    const order = ["Events", "Members", "Recognition", "Team", "Library", "Custom"];
    const map = new Map<string, Template[]>();
    for (const template of templates) {
      const group = templateGroup(template);
      map.set(group, [...(map.get(group) ?? []), template]);
    }
    return [...map.entries()]
      .sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
      .map(([group, rows]) => [group, [...rows].sort((a, b) => a.name.localeCompare(b.name))] as const);
  }, [templates]);

  const sentCount = campaigns.filter((c) => c.status === "sent" || c.status === "queued" || c.status === "sending").length;
  const delivered = campaigns.reduce((sum, c) => sum + (c.stats?.sent ?? 0), 0);
  const sheetOpen = Boolean(editing) || creating;
  const editVars = useMemo(() => previewVars(club, selectedEvent), [club, selectedEvent]);

  return (
    <>
      <PageHeader
        title="Emails"
        subtitle="Preview branded templates and send a demo to any inbox."
        actions={
          canManageTemplates ? (
            <Button variant="secondary" size="sm" onClick={() => openTemplate(null)}>
              <IconPlus size={14} />
              New template
            </Button>
          ) : null
        }
      />
      <main className="animate-rise page-main page-stack">
        <Toast message={error} tone="danger" />
        <Toast message={message} />

        {!club?.logo_url && !loading ? (
          <div className="rounded-2xl border border-line bg-primary-soft/50 px-4 py-3 sm:flex sm:items-center sm:justify-between sm:gap-4">
            <p className="text-sm text-ink">
              Add your club logo so every email header looks like {club?.name ?? "your club"}.
            </p>
            <Button href={sitePaths.profile} variant="secondary" size="sm" className="mt-2 sm:mt-0">
              Club profile
            </Button>
          </div>
        ) : null}

        {loading ? (
          <div className="page-stack">
            <div className="grid gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-[5.75rem] rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-12 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <StatCard
                label="Templates"
                value={templates.length}
                caption="Reusable branded layouts"
                onClick={() => setTab("templates")}
                active={tab === "templates"}
              />
              <StatCard
                label="Sent"
                value={delivered}
                caption={`${sentCount} campaigns · includes demos`}
                onClick={() => setTab("sent")}
                active={tab === "sent"}
              />
            </div>

            <Tabs
              items={[
                { id: "templates", label: "Templates", count: templates.length },
                { id: "sent", label: "Sent", count: campaigns.length },
              ]}
              value={tab}
              onChange={(id) => setTab(id as TabId)}
            />

            {tab === "templates" ? (
              templates.length === 0 ? (
                <EmptyState
                  icon={<IconEmails size={20} />}
                  title="No email templates"
                  body="Create a branded layout you can preview and send as a demo."
                  action={canManageTemplates ? "New template" : undefined}
                  onAction={canManageTemplates ? () => openTemplate(null) : undefined}
                />
              ) : (
                <div className="grid gap-4 lg:grid-cols-[minmax(16rem,0.85fr)_minmax(0,1.15fr)_minmax(18rem,0.95fr)] lg:items-start">
                  <div className="page-stack">
                    {grouped.map(([group, rows]) => (
                      <div key={group} className="page-stack">
                        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">{group}</p>
                        <div className="grid gap-2">
                          {rows.map((template) => {
                            const active = selected?.id === template.id;
                            return (
                              <button
                                key={template.id}
                                type="button"
                                onClick={() => setSelectedId(template.id)}
                                className={cn(
                                  "rounded-2xl border px-3.5 py-3 text-left transition",
                                  active
                                    ? "border-primary/50 bg-primary-soft/70"
                                    : "border-line bg-white hover:bg-canvas/70",
                                )}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-[13px] font-bold text-ink">{template.name}</p>
                                  {template.is_default ? <Badge tone="muted">Default</Badge> : <Badge>Custom</Badge>}
                                </div>
                                <p className="mt-1 line-clamp-2 text-[12px] text-muted">{template.subject || "No subject"}</p>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={sendDemo} className="surface-panel grid gap-4 p-5">
                    <div>
                      <h2 className="text-[15px] font-bold tracking-tight text-ink">
                        {selected?.name ?? "Template"}
                      </h2>
                      <p className="mt-0.5 text-sm text-muted">
                        Send a demo of this template to any email address. Sample names and ticket details are filled in.
                      </p>
                    </div>

                    <Field label="Subject">
                      <Input value={selected?.subject ?? ""} readOnly />
                    </Field>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Sample event" hint="Optional — fills date and venue tags.">
                        <Select value={eventId} onChange={(e) => setEventId(e.target.value)}>
                          <option value="">Demo placeholders</option>
                          {events.map((event) => (
                            <option key={event.id} value={event.id}>
                              {event.title}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="Send demo to" required hint="Any inbox — yours or a teammate’s.">
                        <Input
                          required
                          type="email"
                          value={demoEmail}
                          onChange={(e) => setDemoEmail(e.target.value)}
                          placeholder="you@college.edu"
                          autoComplete="email"
                        />
                      </Field>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" disabled={sending || !selected}>
                        {sending ? "Sending…" : "Send demo email"}
                      </Button>
                      {canManageTemplates && selected ? (
                        <Button type="button" variant="secondary" onClick={() => openTemplate(selected)}>
                          Edit template
                        </Button>
                      ) : null}
                    </div>
                  </form>

                  <div className="lg:sticky lg:top-24">
                    <EmailPreview
                      club={club}
                      subject={selected?.subject ?? ""}
                      theme={previewTheme}
                      bodyHtml={previewHtml}
                      vars={vars}
                      token={token}
                      clubId={club?.id}
                      templateId={selected?.id}
                      eventId={eventId ? Number(eventId) : null}
                    />
                  </div>
                </div>
              )
            ) : null}

            {tab === "sent" ? (
              <Panel title="Sent & demos" subtitle="Demo sends and campaigns that went out" count={campaigns.length} bodyClassName="p-0">
                {campaigns.length === 0 ? (
                  <div className="px-3 pb-4">
                    <EmptyState
                      title="No emails sent yet"
                      body="Pick a template and send a demo to any email address."
                      action="Browse templates"
                      onAction={() => setTab("templates")}
                    />
                  </div>
                ) : (
                  campaigns.map((campaign) => (
                    <div
                      key={campaign.id}
                      className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 last:border-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{campaign.subject}</p>
                        <p className="mt-0.5 text-[13px] text-muted">
                          {campaign.stats?.demo ? "Demo" : campaign.audience === "custom_emails" ? "Custom list" : campaign.audience === "event_registrants" ? "Event guests" : "Club members"}
                          {campaign.event?.title ? ` · ${campaign.event.title}` : ""}
                          {" · "}
                          {formatRelative(campaign.sent_at ?? campaign.created_at)}
                          {" · "}
                          {campaign.stats?.sent ?? 0} sent
                        </p>
                      </div>
                      <Badge tone={statusTone(campaign.status)}>{campaign.status}</Badge>
                    </div>
                  ))
                )}
              </Panel>
            ) : null}
          </>
        )}
      </main>

      <Sheet
        open={sheetOpen}
        onClose={() => {
          if (savingTemplate || resettingTemplate) return;
          setEditing(null);
          setCreating(false);
          setConfirmDeleteTemplate(false);
          setEditError(null);
        }}
        busy={savingTemplate || resettingTemplate}
        title={editing ? "Edit template" : "New template"}
        subtitle="Club logo and name wrap this copy when the email is sent."
        wide
        tall
        footer={
          <div className="flex flex-wrap items-center gap-2">
            {editing?.is_default ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={savingTemplate || resettingTemplate}
                onClick={async () => {
                  if (!token || !club || !editing) return;
                  setEditError(null);
                  setResettingTemplate(true);
                  try {
                    const res = await templateApi.reset(token, club.id, editing.id);
                    openTemplate(res.data);
                    setMessage("Restored the default copy.");
                    load();
                  } catch (err) {
                    setEditError(firstError(err));
                  } finally {
                    setResettingTemplate(false);
                  }
                }}
              >
                {resettingTemplate ? "Restoring…" : "Reset default"}
              </Button>
            ) : null}
            {editing && !editing.is_default ? (
              confirmDeleteTemplate ? (
                <>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    disabled={savingTemplate}
                    onClick={async () => {
                      if (!token || !club || !editing) return;
                      setEditError(null);
                      setSavingTemplate(true);
                      try {
                        await templateApi.destroy(token, club.id, editing.id);
                        setEditing(null);
                        setCreating(false);
                        setConfirmDeleteTemplate(false);
                        setMessage("Template deleted.");
                        load();
                      } catch (err) {
                        setEditError(firstError(err));
                      } finally {
                        setSavingTemplate(false);
                      }
                    }}
                  >
                    Delete forever
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={savingTemplate}
                    onClick={() => setConfirmDeleteTemplate(false)}
                  >
                    Keep
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={savingTemplate}
                  onClick={() => setConfirmDeleteTemplate(true)}
                >
                  Delete
                </Button>
              )
            ) : null}
            <span className="flex-1" />
            <Button
              type="button"
              variant="secondary"
              disabled={savingTemplate || resettingTemplate}
              onClick={() => {
                setEditing(null);
                setCreating(false);
                setConfirmDeleteTemplate(false);
                setEditError(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" form="email-template-form" disabled={savingTemplate || resettingTemplate}>
              {savingTemplate ? "Saving…" : editing ? "Save template" : "Create template"}
            </Button>
          </div>
        }
      >
        <form id="email-template-form" onSubmit={saveTemplate} className="grid gap-4 lg:grid-cols-2">
          <div className="grid gap-3">
            <Toast message={editError} tone="danger" autoHideMs={false} />
            <Field label="Name" required>
              <Input required value={editName} onChange={(e) => setEditName(e.target.value)} />
            </Field>
            <Field label="Subject">
              <Input value={editSubject} onChange={(e) => setEditSubject(e.target.value)} />
            </Field>
            <EmailEditor
              theme={editTheme}
              bodyHtml={editHtml}
              mode={editMode}
              onThemeChange={setEditTheme}
              onBodyHtmlChange={setEditHtml}
              onModeChange={setEditMode}
            />
          </div>
          <EmailPreview
            club={club}
            subject={editSubject}
            theme={editMode === "visual" ? editTheme : null}
            bodyHtml={editMode === "visual" ? compileEmailHtml(editTheme) : editHtml}
            vars={editVars}
            token={token}
            clubId={club?.id}
            templateId={editing?.id}
            eventId={eventId ? Number(eventId) : null}
          />
        </form>
      </Sheet>
    </>
  );
}
