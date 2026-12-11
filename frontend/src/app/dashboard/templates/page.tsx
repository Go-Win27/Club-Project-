"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { firstError, templateApi, type EmailTheme, type Template } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { sitePaths } from "@/lib/site";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  PageHeader,
  SearchInput,
  Sheet,
  Skeleton,
  StatCard,
  Tabs,
  Toast,
} from "@/components/ui";
import { EmailEditor } from "@/components/emails/EmailEditor";
import { EmailPreview } from "@/components/emails/EmailPreview";
import { HtmlEditor } from "@/components/templates/HtmlEditor";
import { TemplatePreview } from "@/components/templates/TemplatePreview";
import {
  IconCertificates,
  IconChevron,
  IconCopy,
  IconEmails,
  IconLetters,
  IconPlus,
  IconTemplates,
} from "@/components/icons";
import { compileEmailHtml, emptyEmailTheme, normalizeEmailTheme } from "@/lib/email-theme";
import { formatRelative } from "@/lib/format";
import {
  TEMPLATE_TYPES,
  TYPE_COPY,
  applyMergeTags,
  blankTemplate,
  sampleVars,
  type TemplateType,
} from "@/lib/templates";
import { cn } from "@/lib/cn";

const TYPE_ICON = {
  email: IconEmails,
  letter: IconLetters,
  certificate: IconCertificates,
} as const;

type FormState = {
  type: TemplateType;
  name: string;
  subject: string;
  body_html: string;
  theme: EmailTheme;
  mode: "visual" | "html";
};

function toForm(template?: Pick<Template, "type" | "name" | "subject" | "body_html" | "theme"> | null, type: TemplateType = "email"): FormState {
  if (!template) {
    const blank = blankTemplate(type);
    return {
      type,
      name: blank.name,
      subject: blank.subject ?? "",
      body_html: blank.body_html,
      theme: blank.theme ? normalizeEmailTheme(blank.theme) : emptyEmailTheme(),
      mode: type === "email" ? "visual" : "html",
    };
  }
  const nextType = (template.type as TemplateType) || type;
  return {
    type: nextType,
    name: template.name,
    subject: template.subject ?? "",
    body_html: template.body_html,
    theme: template.theme ? normalizeEmailTheme(template.theme) : emptyEmailTheme(),
    mode: nextType === "email" && template.theme ? "visual" : "html",
  };
}

export default function TemplatesPage() {
  const { token, club, hasPermission } = useAuthStore();
  const canManage = hasPermission("templates.manage");
  const [templates, setTemplates] = useState<Template[]>([]);
  const [tab, setTab] = useState<TemplateType>("email");
  const [group, setGroup] = useState("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selected, setSelected] = useState<Template | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<FormState>(toForm(null, "email"));
  const [editorMode, setEditorMode] = useState<"write" | "html">("write");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);

  const vars = useMemo(() => sampleVars(club), [club]);
  const open = creating || Boolean(selected);
  const copy = TYPE_COPY[form.type];

  const load = useCallback(async () => {
    if (!token || !club) return;
    setError(null);
    const res = await templateApi.list(token, club.id);
    setTemplates(res.data);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id]);

  useEffect(() => {
    if (!token || !club) return;
    load()
      .catch((err) => setError(firstError(err)))
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, load]);

  const counts = useMemo(
    () => ({
      email: templates.filter((item) => item.type === "email").length,
      letter: templates.filter((item) => item.type === "letter").length,
      certificate: templates.filter((item) => item.type === "certificate").length,
    }),
    [templates],
  );

  const groups = useMemo(() => {
    const values = templates
      .filter((item) => item.type === "email")
      .map((item) => item.theme?.group)
      .filter((value): value is string => Boolean(value));
    return [...new Set(values)];
  }, [templates]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return templates.filter((item) => {
      if (item.type !== tab) return false;
      if (tab === "email" && group !== "all" && item.theme?.group !== group) return false;
      if (!q) return true;
      return `${item.name} ${item.subject ?? ""} ${item.theme?.group ?? ""}`.toLowerCase().includes(q);
    });
  }, [templates, tab, group, query]);

  function openNew(type: TemplateType = tab) {
    setSheetError(null);
    setConfirmDelete(false);
    setEditorMode("write");
    setSelected(null);
    setForm(toForm(null, type));
    setCreating(true);
  }

  function openEdit(template: Template) {
    setSheetError(null);
    setConfirmDelete(false);
    setEditorMode("write");
    setCreating(false);
    setSelected(template);
    setForm(toForm(template));
  }

  function closeSheet() {
    setCreating(false);
    setSelected(null);
    setConfirmDelete(false);
    setSheetError(null);
  }

  function payload() {
    const isEmail = form.type === "email";
    const visual = isEmail && form.mode === "visual";
    return {
      type: form.type,
      name: form.name.trim(),
      subject: form.subject.trim() || null,
      theme: visual ? form.theme : isEmail ? selected?.theme ?? null : null,
      body_html: visual ? compileEmailHtml(form.theme) : form.body_html,
    };
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!token || !club) return;
    setSheetError(null);
    setSaving(true);
    try {
      if (selected) {
        await templateApi.update(token, club.id, selected.id, payload());
        setSuccess("Template saved.");
      } else {
        await templateApi.save(token, club.id, payload());
        setTab(form.type);
        setSuccess("Template created.");
      }
      await load();
      closeSheet();
    } catch (err) {
      setSheetError(firstError(err));
    } finally {
      setSaving(false);
    }
  }

  async function duplicate(template: Template) {
    if (!token || !club) return;
    setSheetError(null);
    try {
      const res = await templateApi.save(token, club.id, {
        type: template.type,
        name: `${template.name} copy`,
        subject: template.subject,
        body_html: template.body_html,
        theme: template.theme,
        is_default: false,
      });
      setSuccess("Duplicate created.");
      await load();
      openEdit(res.data);
    } catch (err) {
      setSheetError(firstError(err));
    }
  }

  async function restore() {
    if (!token || !club || !selected) return;
    setSheetError(null);
    try {
      const res = await templateApi.reset(token, club.id, selected.id);
      setSelected(res.data);
      setForm(toForm(res.data));
      setSuccess("Restored to the starter copy.");
      await load();
    } catch (err) {
      setSheetError(firstError(err));
    }
  }

  async function destroy() {
    if (!token || !club || !selected) return;
    setSheetError(null);
    try {
      await templateApi.destroy(token, club.id, selected.id);
      setSuccess("Template deleted.");
      closeSheet();
      await load();
    } catch (err) {
      setSheetError(firstError(err));
    }
  }

  return (
    <>
      <PageHeader
        title="Templates"
        subtitle="Branded emails, permission letters, sponsor correspondence, and certificates — with club identity locked in."
        actions={
          canManage ? (
            <Button size="sm" onClick={() => openNew()}>
              <IconPlus size={14} />
              New template
            </Button>
          ) : null
        }
      />
      <main className="animate-rise page-main page-stack">
        <Toast message={error} tone="danger" />
        <Toast message={success} />

        {!club?.logo_url && !loading ? (
          <div className="rounded-2xl border border-line bg-primary-soft/50 px-4 py-3 sm:flex sm:items-center sm:justify-between sm:gap-4">
            <p className="text-sm text-ink">
              Add a logo on your public profile so emails, letters, and certificates carry {club?.name ?? "your club"} branding.
            </p>
            <Button href={sitePaths.profile} variant="secondary" size="sm" className="mt-2 sm:mt-0">
              Club profile
            </Button>
          </div>
        ) : null}

        {loading && templates.length === 0 ? (
          <div className="page-stack">
            <div className="grid gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-[5.75rem] rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-12 rounded-xl" />
            <Skeleton className="h-48 rounded-xl" />
          </div>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              {TEMPLATE_TYPES.map((item) => (
                <StatCard
                  key={item.id}
                  label={item.label}
                  value={counts[item.id]}
                  caption={item.hint}
                  active={tab === item.id}
                  onClick={() => {
                    setTab(item.id);
                    setGroup("all");
                  }}
                />
              ))}
            </div>

            <div className="cu-toolbar">
              <Tabs
                variant="bare"
                className="min-w-0 flex-1"
                value={tab}
                onChange={(id) => {
                  setTab(id as TemplateType);
                  setGroup("all");
                }}
                items={TEMPLATE_TYPES.map((item) => ({
                  id: item.id,
                  label: item.label,
                  count: counts[item.id],
                }))}
              />
              <SearchInput
                className="cu-search w-full sm:w-64 sm:shrink-0"
                placeholder={`Search ${tab} templates`}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>

            {tab === "email" && groups.length > 1 ? (
              <div className="flex flex-wrap gap-1.5">
                <button type="button" className={cn("chip", group === "all" && "chip-on")} onClick={() => setGroup("all")}>
                  All
                </button>
                {groups.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={cn("chip", group === item && "chip-on")}
                    onClick={() => setGroup(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            ) : null}

            {visible.length === 0 ? (
              <EmptyState
                icon={<IconTemplates size={18} />}
                title={query ? "No matching templates" : TYPE_COPY[tab].empty}
                body={
                  query
                    ? "Try another name."
                    : "Your club logo, name, and college appear automatically. You edit the copy."
                }
                action={!query && canManage ? `New ${TYPE_COPY[tab].kicker.toLowerCase()}` : undefined}
                onAction={!query && canManage ? () => openNew(tab) : undefined}
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {visible.map((template) => {
                  const Icon = TYPE_ICON[template.type as TemplateType] ?? IconTemplates;
                  const subjectPreview = applyMergeTags(template.subject || "", vars);
                  return (
                    <button
                      key={template.id}
                      type="button"
                      onClick={() => openEdit(template)}
                      className="surface-panel card-hover overflow-hidden text-left"
                    >
                      <div className="pointer-events-none h-[10.5rem] overflow-hidden border-b border-line bg-[#eef0f7]">
                        <div className="p-2.5">
                          <TemplatePreview
                            compact
                            type={template.type}
                            subject={template.subject}
                            bodyHtml={template.body_html}
                            vars={vars}
                            club={club}
                            theme={template.theme}
                          />
                        </div>
                      </div>
                      <div className="flex items-start justify-between gap-3 px-4 py-3.5">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-soft text-primary">
                              <Icon size={14} />
                            </span>
                            <p className="truncate text-sm font-semibold text-ink">{template.name}</p>
                            {template.is_default ? <Badge>Starter</Badge> : null}
                            {template.theme?.group ? <Badge tone="muted">{template.theme.group}</Badge> : null}
                          </div>
                          <p className="mt-1 truncate text-[13px] text-muted">
                            {subjectPreview || TYPE_COPY[template.type as TemplateType].kicker}
                            {template.updated_at ? (
                              <>
                                <span className="text-line"> · </span>
                                {formatRelative(template.updated_at)}
                              </>
                            ) : null}
                          </p>
                        </div>
                        <IconChevron size={16} className="-rotate-90 opacity-40" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      <Sheet
        open={open}
        onClose={closeSheet}
        busy={saving}
        xl
        tall
        title={selected ? selected.name : `New ${copy.kicker.toLowerCase()}`}
        subtitle={`${club?.name || "Club"} branding is applied automatically. Sample names appear only in the preview.`}
        footer={
          <div className="flex flex-wrap items-center gap-2">
            {selected && !selected.is_default ? (
              confirmDelete ? (
                <>
                  <Button variant="danger" size="sm" disabled={saving} onClick={destroy}>
                    Delete forever
                  </Button>
                  <Button variant="ghost" size="sm" disabled={saving} onClick={() => setConfirmDelete(false)}>
                    Keep
                  </Button>
                </>
              ) : (
                <Button variant="ghost" size="sm" disabled={saving} onClick={() => setConfirmDelete(true)}>
                  Delete
                </Button>
              )
            ) : null}
            {selected?.key ? (
              <Button variant="ghost" size="sm" disabled={saving} onClick={restore}>
                Restore starter
              </Button>
            ) : null}
            {selected ? (
              <Button variant="secondary" size="sm" disabled={saving} onClick={() => duplicate(selected)}>
                <IconCopy size={14} />
                Duplicate
              </Button>
            ) : null}
            <span className="flex-1" />
            <Button variant="secondary" size="sm" disabled={saving} onClick={closeSheet}>
              Cancel
            </Button>
            {canManage ? (
              <Button size="sm" form="template-form" type="submit" disabled={saving}>
                {saving ? "Saving…" : selected ? "Save" : "Create"}
              </Button>
            ) : null}
          </div>
        }
      >
        <form id="template-form" onSubmit={save} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.95fr)] lg:items-start">
          <div className="grid gap-3">
            {!selected ? (
              <div className="flex flex-wrap gap-1.5">
                {TEMPLATE_TYPES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={cn("chip", form.type === item.id && "chip-on")}
                    onClick={() => setForm(toForm(null, item.id))}
                  >
                    {item.label.replace(/s$/, "")}
                  </button>
                ))}
              </div>
            ) : (
              <Badge>{copy.kicker}</Badge>
            )}

            <Field label="Internal name" required>
              <Input
                required
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="Event reminder"
              />
            </Field>
            <Field label={copy.subjectLabel} hint={copy.subjectHint}>
              <Input
                value={form.subject}
                onChange={(event) => setForm({ ...form, subject: event.target.value })}
                placeholder={copy.subjectLabel}
              />
            </Field>

            {form.type === "email" ? (
              <EmailEditor
                theme={form.theme}
                bodyHtml={form.body_html}
                mode={form.mode}
                onThemeChange={(theme) => setForm({ ...form, theme })}
                onBodyHtmlChange={(body_html) => setForm({ ...form, body_html })}
                onModeChange={(mode) => setForm({ ...form, mode })}
              />
            ) : (
              <div>
                <p className="field-label mb-1.5">{copy.bodyHint}</p>
                <HtmlEditor
                  type={form.type}
                  value={form.body_html}
                  onChange={(body_html) => setForm({ ...form, body_html })}
                  mode={editorMode}
                  onModeChange={setEditorMode}
                />
              </div>
            )}
            <Toast message={sheetError} tone="danger" autoHideMs={false} />
          </div>

          <div className="lg:sticky lg:top-0">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-muted">Live preview</p>
            {form.type === "email" ? (
              <EmailPreview
                club={club}
                subject={form.subject}
                theme={form.mode === "visual" ? form.theme : null}
                bodyHtml={form.mode === "visual" ? compileEmailHtml(form.theme) : form.body_html}
                vars={vars}
                token={token}
                clubId={club?.id}
                templateId={selected?.id}
              />
            ) : (
              <div className="overflow-hidden rounded-2xl border border-line bg-[#eef0f7] p-3">
                <TemplatePreview
                  type={form.type}
                  subject={form.subject}
                  bodyHtml={form.body_html}
                  vars={vars}
                  club={club}
                  theme={form.theme}
                />
              </div>
            )}
          </div>
        </form>
      </Sheet>
    </>
  );
}
