"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { campaignApi, firstError, templateApi, type Campaign, type EmailTheme, type Template } from "@/lib/api";
import { useEventWorkspace } from "@/components/events/EventWorkspace";
import { useAuthStore } from "@/store/auth";
import { Badge, Button, EmptyState, Field, Input, Select, Toast, statusTone } from "@/components/ui";
import { EmailEditor } from "@/components/emails/EmailEditor";
import { EmailPreview } from "@/components/emails/EmailPreview";
import { compileEmailHtml, emptyEmailTheme, normalizeEmailTheme, previewVars } from "@/lib/email-theme";

export default function EventEmailsPage() {
  const { id } = useParams<{ id: string }>();
  const { event } = useEventWorkspace();
  const { token, club } = useAuthStore();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [subject, setSubject] = useState("");
  const [theme, setTheme] = useState<EmailTheme>(emptyEmailTheme());
  const [bodyHtml, setBodyHtml] = useState("");
  const [mode, setMode] = useState<"visual" | "html">("visual");
  const [templateId, setTemplateId] = useState("");

  const applyTemplate = useCallback((template: Template) => {
    setTemplateId(String(template.id));
    setSubject(template.subject ?? "");
    setBodyHtml(template.body_html);
    if (template.theme) {
      setTheme(normalizeEmailTheme(template.theme));
      setMode("visual");
    } else {
      setTheme(emptyEmailTheme());
      setMode("html");
    }
  }, []);

  const load = useCallback(async () => {
    if (!token || !club) return;
    const [campaignRes, templateRes] = await Promise.all([
      campaignApi.list(token, club.id, Number(id)),
      templateApi.list(token, club.id, "email"),
    ]);
    setCampaigns(campaignRes.data);
    setTemplates(templateRes.data);
    return templateRes.data;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, id]);

  useEffect(() => {
    load()
      .then((rows) => {
        const reminder = rows?.find((row) => row.key === "email.event_reminder") ?? rows?.[0];
        if (reminder) applyTemplate(reminder);
      })
      .catch(() => undefined);
  }, [load, applyTemplate]);

  const vars = useMemo(() => previewVars(club, event), [club, event]);
  const compiled = mode === "visual" ? compileEmailHtml(theme) : bodyHtml;

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!token || !club) return;
    setError(null);
    setSending(true);
    try {
      await campaignApi.create(token, club.id, {
        subject,
        body_html: compiled,
        audience: "event_registrants",
        event_id: Number(id),
        template_id: templateId ? Number(templateId) : null,
        send: true,
      });
      setMessage("Campaign queued for this event.");
      load();
    } catch (err) {
      setError(firstError(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="animate-rise page-main grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.9fr)] lg:items-start">
      <form onSubmit={send} className="surface-panel grid gap-3 p-5">
        <div>
          <h2 className="text-sm font-extrabold text-ink">Email registrants</h2>
          <p className="mt-0.5 text-xs text-muted">
            Audience is locked to {event?.title ?? "this event"}. Copy uses your club logo and colors.
          </p>
        </div>
        <Field label="Template">
          <Select
            value={templateId}
            onChange={(e) => {
              const next = templates.find((row) => String(row.id) === e.target.value);
              if (next) applyTemplate(next);
              else setTemplateId("");
            }}
          >
            <option value="">Custom</option>
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Subject" required>
          <Input required value={subject} onChange={(e) => setSubject(e.target.value)} />
        </Field>
        <EmailEditor
          theme={theme}
          bodyHtml={bodyHtml}
          mode={mode}
          onThemeChange={setTheme}
          onBodyHtmlChange={setBodyHtml}
          onModeChange={setMode}
        />
        <Button type="submit" disabled={sending}>
          {sending ? "Sending…" : "Send campaign"}
        </Button>
        <Toast message={error} tone="danger" />
        <Toast message={message} />
      </form>
      <div className="space-y-3">
        <EmailPreview
          club={club}
          subject={subject}
          theme={mode === "visual" ? theme : null}
          bodyHtml={compiled}
          vars={vars}
          token={token}
          clubId={club?.id}
          templateId={templateId ? Number(templateId) : null}
          eventId={Number(id)}
        />
        {campaigns.length === 0 ? (
          <EmptyState title="No campaigns yet" body="Send reminders, last-call emails, or winner announcements from here." />
        ) : (
          campaigns.map((campaign) => (
            <div key={campaign.id} className="surface-panel px-3 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-semibold text-ink">{campaign.subject}</p>
                <Badge tone={statusTone(campaign.status)}>{campaign.status}</Badge>
              </div>
              <p className="text-xs text-muted">
                {campaign.stats?.sent ?? 0} sent · {campaign.stats?.failed ?? 0} failed
              </p>
            </div>
          ))
        )}
      </div>
    </main>
  );
}
