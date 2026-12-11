"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  eventApi,
  firstError,
  letterApi,
  templateApi,
  type EventItem,
  type Letter,
  type Template,
} from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  Sheet,
  Toast,
  statusTone,
} from "@/components/ui";
import { IconLetters } from "@/components/icons";
import {
  SignatureRequiredSheet,
  SignatureSetupBanner,
} from "@/components/club/SignatureRequiredSheet";
import { HtmlEditor } from "@/components/templates/HtmlEditor";
import {
  LetterDocument,
  formatLetterDate,
  letterRef,
} from "@/components/letters/LetterDocument";
import { ScaledDocPreview, PREVIEW_PAGES } from "@/components/templates/ScaledDocPreview";
import { applyMergeTags, starterBody, starterSubject } from "@/lib/templates";
import { formatDateTime, formatRelative } from "@/lib/format";
import { sitePaths } from "@/lib/site";
import { clubHasSignature } from "@/lib/signature-styles";

type FormState = {
  id?: number;
  status?: string;
  title: string;
  faculty_name: string;
  faculty_email: string;
  faculty_designation: string;
  event_id: string;
  template_id: string;
  body_html: string;
};

const emptyForm = (): FormState => ({
  title: starterSubject("letter"),
  faculty_name: "",
  faculty_email: "",
  faculty_designation: "",
  event_id: "",
  template_id: "",
  body_html: starterBody("letter"),
});

function canEdit(status: string) {
  return status === "draft" || status === "sent" || status === "expired" || status === "rejected";
}

function canSend(status: string) {
  return status === "draft" || status === "sent" || status === "expired" || status === "rejected";
}

export default function LettersPage() {
  const { token, club, hasPermission } = useAuthStore();
  const searchParams = useSearchParams();
  const letterDeepLink = searchParams.get("letter");
  const canCreate = hasPermission("letters.create");
  const canSendOtp = hasPermission("letters.send");
  const [letters, setLetters] = useState<Letter[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [editorMode, setEditorMode] = useState<"write" | "html">("write");
  const [form, setForm] = useState<FormState>(emptyForm);
  const [previewLetter, setPreviewLetter] = useState<Letter | null>(null);
  const [deepLinkHandled, setDeepLinkHandled] = useState(false);
  const [signaturePromptOpen, setSignaturePromptOpen] = useState(false);

  const needsSignature = !clubHasSignature(club);

  function requireSignature(): boolean {
    if (!needsSignature) return true;
    setError(null);
    setSignaturePromptOpen(true);
    return false;
  }

  const load = useCallback(async () => {
    if (!token || !club) return;
    setError(null);
    try {
      const [letterRes, eventRes, templateRes] = await Promise.allSettled([
        letterApi.list(token, club.id),
        eventApi.list(token, club.id),
        templateApi.list(token, club.id, "letter"),
      ]);

      if (letterRes.status === "fulfilled") setLetters(letterRes.value.data);
      else throw letterRes.reason;

      if (eventRes.status === "fulfilled") setEvents(eventRes.value.data);

      if (templateRes.status === "fulfilled") setTemplates(templateRes.value.data);
    } catch (err) {
      setError(firstError(err));
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id]);

  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  useEffect(() => {
    if (deepLinkHandled || loading || !letterDeepLink || letters.length === 0) return;
    const id = Number(letterDeepLink);
    if (!Number.isFinite(id)) {
      setDeepLinkHandled(true);
      return;
    }
    const match = letters.find((row) => row.id === id);
    if (match) {
      setPreviewLetter(match);
    }
    setDeepLinkHandled(true);
  }, [deepLinkHandled, loading, letterDeepLink, letters]);

  const selectedEvent = useMemo(
    () => events.find((ev) => String(ev.id) === form.event_id) ?? null,
    [events, form.event_id],
  );

  const selectedTemplate = useMemo(
    () => templates.find((t) => String(t.id) === form.template_id) ?? null,
    [templates, form.template_id],
  );

  const previewVars = useMemo(
    () => ({
      faculty_name: form.faculty_name || "Faculty name",
      faculty_designation: form.faculty_designation || "Designation",
      college_name: club?.college_name || "College",
      club_name: club?.name || "Club",
      event_name: selectedEvent?.title || "Event name",
      venue: selectedEvent?.venue || "Venue",
      starts_at: selectedEvent?.starts_at ? formatDateTime(selectedEvent.starts_at) : "Date & time",
    }),
    [form.faculty_name, form.faculty_designation, club?.name, club?.college_name, selectedEvent],
  );

  const previewTitle = applyMergeTags(form.title || "", previewVars);
  const previewBody = applyMergeTags(form.body_html || "", previewVars);

  function openCreate() {
    const permission = templates.find((t) => t.key === "letter.permission_request") ?? templates[0];
    setForm({
      ...emptyForm(),
      template_id: permission ? String(permission.id) : "",
      title: permission?.subject || starterSubject("letter"),
      body_html: permission?.body_html || starterBody("letter"),
    });
    setEditorMode("write");
    setError(null);
    setSuccess(null);
    setOpen(true);
  }

  function openEdit(letter: Letter) {
    setForm({
      id: letter.id,
      status: letter.status,
      title: letter.title,
      faculty_name: letter.faculty_name,
      faculty_email: letter.faculty_email,
      faculty_designation: letter.faculty_designation || "",
      event_id: letter.event_id ? String(letter.event_id) : "",
      template_id: letter.template_id ? String(letter.template_id) : "",
      body_html: letter.body_html,
    });
    setEditorMode("write");
    setError(null);
    setSuccess(null);
    setOpen(true);
  }

  function applyTemplate(templateId: string) {
    const template = templates.find((t) => String(t.id) === templateId);
    setForm((prev) => ({
      ...prev,
      template_id: templateId,
      title: template?.subject || prev.title || starterSubject("letter"),
      body_html: template?.body_html || prev.body_html || starterBody("letter"),
    }));
  }

  function letterPayload() {
    return {
      title: form.title,
      faculty_name: form.faculty_name,
      faculty_email: form.faculty_email,
      faculty_designation: form.faculty_designation || null,
      event_id: form.event_id ? Number(form.event_id) : null,
      template_id: form.template_id ? Number(form.template_id) : null,
      body_html: form.body_html,
    };
  }

  async function save(e?: FormEvent) {
    e?.preventDefault();
    if (!token || !club || !canCreate) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const wasEdit = Boolean(form.id);
      const revised = wasEdit && (form.status === "sent" || form.status === "expired" || form.status === "rejected");
      const res = await (form.id
        ? letterApi.update(token, club.id, form.id, letterPayload())
        : letterApi.create(token, club.id, letterPayload()));
      setSuccess(
        revised
          ? "Changes saved. The previous OTP is no longer valid — send a new one to faculty."
          : wasEdit
            ? "Letter updated. Preview the PDF, then send for OTP approval."
            : "Letter saved as draft.",
      );
      setOpen(false);
      await load();
      return res.data;
    } catch (err) {
      setError(firstError(err));
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function send(id: number) {
    if (!token || !club || !canSendOtp) return false;
    if (!requireSignature()) return false;
    setSendingId(id);
    setError(null);
    try {
      await letterApi.send(token, club.id, id);
      setSuccess("OTP emailed to faculty. They have 7 days to approve.");
      setOpen(false);
      setPreviewLetter(null);
      await load();
      return true;
    } catch (err) {
      setError(firstError(err));
      return false;
    } finally {
      setSendingId(null);
    }
  }

  /** Save the current form, then email faculty the OTP — works for new drafts too. */
  async function saveAndSend() {
    if (!token || !club || !canSendOtp) return;
    if (!requireSignature()) return;
    if (!canCreate && !form.id) return;

    setError(null);
    setSuccess(null);
    setSaving(true);
    let letterId = form.id;
    try {
      if (canCreate) {
        const res = await (form.id
          ? letterApi.update(token, club.id, form.id, letterPayload())
          : letterApi.create(token, club.id, letterPayload()));
        letterId = res.data.id;
        setForm((prev) => ({
          ...prev,
          id: res.data.id,
          status: res.data.status,
        }));
      }
    } catch (err) {
      setError(firstError(err));
      setSaving(false);
      return;
    } finally {
      setSaving(false);
    }

    if (!letterId) return;
    await send(letterId);
  }

  const formBusy = saving || sendingId != null;
  const sendLabel =
    form.status === "sent"
      ? "Resend"
      : form.status === "rejected" || form.status === "expired"
        ? "Send again"
        : "Send";

  const steps = [
    { n: "1", label: "Draft", hint: "Write on letterhead" },
    { n: "2", label: "Preview", hint: "Check before send" },
    { n: "3", label: "OTP", hint: "Faculty approve" },
  ];

  const draftCount = letters.filter((l) => l.status === "draft").length;
  const sentCount = letters.filter((l) => l.status === "sent").length;
  const decidedCount = letters.filter((l) =>
    ["approved", "rejected", "expired"].includes(l.status),
  ).length;

  return (
    <>
      <PageHeader
        title="Permission letters"
        subtitle="Draft on club letterhead, preview the PDF, then email faculty a one-time OTP to approve."
        actions={
          canCreate ? (
            <Button onClick={openCreate}>New letter</Button>
          ) : undefined
        }
      />
      <main className="animate-rise page-main space-y-5">
        <div className="grid gap-2 sm:grid-cols-3">
          {steps.map((step) => (
            <div
              key={step.n}
              className="flex items-start gap-3 rounded-2xl border border-line bg-surface px-3.5 py-3"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[13px] font-extrabold text-primary">
                {step.n}
              </span>
              <div className="min-w-0 pt-0.5">
                <p className="text-[13px] font-extrabold text-ink">{step.label}</p>
                <p className="mt-0.5 text-[12px] text-muted">{step.hint}</p>
              </div>
            </div>
          ))}
        </div>

        {!loading && letters.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-[12px] font-semibold text-muted ring-1 ring-line">
              <span className="tabular-nums text-ink">{letters.length}</span> total
            </span>
            {draftCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-3 py-1 text-[12px] font-semibold text-amber-700">
                <span className="tabular-nums">{draftCount}</span> draft
              </span>
            ) : null}
            {sentCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[12px] font-semibold text-emerald-700">
                <span className="tabular-nums">{sentCount}</span> awaiting OTP
              </span>
            ) : null}
            {decidedCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-canvas px-3 py-1 text-[12px] font-semibold text-muted ring-1 ring-line">
                <span className="tabular-nums text-ink">{decidedCount}</span> decided
              </span>
            ) : null}
          </div>
        ) : null}

        <Toast message={error} tone="danger" />
        <Toast message={success} tone="success" />

        {needsSignature && canSendOtp ? (
          <SignatureSetupBanner onRequestSetup={() => setSignaturePromptOpen(true)} />
        ) : null}

        {loading ? (
          <div className="rounded-2xl border border-line bg-surface px-5 py-10 text-center text-sm text-muted">
            Loading letters…
          </div>
        ) : letters.length === 0 ? (
          <EmptyState
            title="No permission letters yet"
            body="Create a letter from a template, preview the letterhead, then email faculty an OTP to approve."
            action={canCreate ? "Create first letter" : undefined}
            onAction={canCreate ? openCreate : undefined}
          />
        ) : (
          <ul className="space-y-3">
            {letters.map((letter) => {
              const ref = letter.ref || letterRef(club?.id, letter.id);
              return (
                <li
                  key={letter.id}
                  className="rounded-2xl border border-line bg-surface p-4 transition hover:border-primary/25 hover:shadow-[var(--shadow-sm)] sm:p-5"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <button
                      type="button"
                      onClick={() => setPreviewLetter(letter)}
                      className="min-w-0 flex-1 cursor-pointer text-left"
                    >
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                          <IconLetters size={18} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-[15px] font-extrabold leading-snug tracking-tight text-ink">
                              {letter.title}
                            </p>
                            <Badge tone={statusTone(letter.status)}>{letter.status}</Badge>
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <span className="inline-flex max-w-full truncate rounded-md bg-canvas px-2 py-0.5 font-mono text-[11px] font-semibold text-muted">
                              {ref}
                            </span>
                            {letter.event_title ? (
                              <span className="inline-flex max-w-full truncate rounded-md bg-canvas px-2 py-0.5 text-[11px] font-semibold text-muted">
                                {letter.event_title}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-2.5 text-[13px] font-semibold text-ink">
                            {letter.faculty_name}
                            {letter.faculty_designation ? (
                              <span className="font-medium text-muted"> · {letter.faculty_designation}</span>
                            ) : null}
                          </p>
                          <p className="mt-0.5 text-[12px] text-muted">
                            {letter.faculty_email}
                            {letter.created_at ? (
                              <span> · {formatRelative(letter.created_at)}</span>
                            ) : null}
                          </p>
                        </div>
                      </div>
                    </button>

                    <div className="flex flex-wrap items-center gap-2 sm:max-w-[14rem] sm:justify-end sm:pt-0.5">
                      <Button size="sm" variant="secondary" onClick={() => setPreviewLetter(letter)}>
                        Preview
                      </Button>
                      {canCreate && canEdit(letter.status) ? (
                        <Button size="sm" variant="secondary" onClick={() => openEdit(letter)}>
                          {letter.status === "sent" ? "Modify" : "Edit"}
                        </Button>
                      ) : null}
                      {canSendOtp && canSend(letter.status) ? (
                        <Button size="sm" onClick={() => send(letter.id)} disabled={sendingId === letter.id}>
                          {sendingId === letter.id
                            ? "Sending…"
                            : letter.status === "sent"
                              ? "Resend OTP"
                              : letter.status === "rejected"
                                ? "Send again"
                                : "Send OTP"}
                        </Button>
                      ) : null}
                      {letter.pdf_url ? (
                        <Button href={letter.pdf_url} variant="ghost" size="sm">
                          PDF
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <p className="text-center text-[13px] text-muted sm:text-left">
          Need a different format? Manage letter templates in{" "}
          <a className="font-semibold text-primary hover:underline" href={sitePaths.templates}>
            Templates
          </a>
          .
        </p>
      </main>

      <Sheet
        open={open}
        onClose={() => {
          if (!formBusy) setOpen(false);
        }}
        busy={formBusy}
        title={form.id ? "Edit permission letter" : "New permission letter"}
        subtitle={
          form.status === "sent"
            ? "Faculty asked for changes? Update the letter, save, then send a new OTP. The previous code will stop working."
            : "Fill faculty details, edit the body, and check the live letterhead preview before sending."
        }
        xl
        tall
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted">
              {needsSignature
                ? "Add a signature before sending — we’ll guide you if it’s missing."
                : form.status === "sent"
                  ? "Saving voids the current OTP. Send again after you finish edits."
                  : "Save a draft anytime, or send now — faculty get a 6-digit OTP (7 days)."}
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button variant="ghost" disabled={formBusy} onClick={() => setOpen(false)}>
                Cancel
              </Button>
              {canCreate ? (
                <Button variant="secondary" onClick={() => void save()} disabled={formBusy} loading={saving && sendingId == null}>
                  {saving && sendingId == null ? "Saving…" : "Save draft"}
                </Button>
              ) : null}
              {canSendOtp && (!form.status || canSend(form.status)) ? (
                <Button onClick={() => void saveAndSend()} disabled={formBusy} loading={sendingId != null}>
                  {sendingId != null ? "Sending…" : sendLabel}
                </Button>
              ) : null}
            </div>
          </div>
        }
      >
        <form onSubmit={save} className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <Field label="Template">
              <Select
                value={form.template_id}
                onChange={(e) => applyTemplate(e.target.value)}
              >
                <option value="">Custom / blank</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Linked event">
              <Select value={form.event_id} onChange={(e) => setForm({ ...form, event_id: e.target.value })}>
                <option value="">None</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Subject">
              <Input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Permission to organise…"
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Faculty name">
                <Input
                  required
                  value={form.faculty_name}
                  onChange={(e) => setForm({ ...form, faculty_name: e.target.value })}
                />
              </Field>
              <Field label="Designation">
                <Input
                  value={form.faculty_designation}
                  onChange={(e) => setForm({ ...form, faculty_designation: e.target.value })}
                  placeholder="Dean / HOD / Faculty advisor"
                />
              </Field>
            </div>
            <Field label="Faculty email">
              <Input
                required
                type="email"
                value={form.faculty_email}
                onChange={(e) => setForm({ ...form, faculty_email: e.target.value })}
              />
            </Field>
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <p className="field-label mb-0">Letter body</p>
                {selectedTemplate ? (
                  <button
                    type="button"
                    className="text-[11px] font-semibold text-primary hover:underline"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        title: selectedTemplate.subject || prev.title,
                        body_html: selectedTemplate.body_html,
                      }))
                    }
                  >
                    Reset from template
                  </button>
                ) : null}
              </div>
              <HtmlEditor
                type="letter"
                value={form.body_html}
                onChange={(html) => setForm({ ...form, body_html: html })}
                mode={editorMode}
                onModeChange={setEditorMode}
              />
            </div>
            <Toast message={error} tone="danger" autoHideMs={false} />
            <Toast message={success} tone="success" />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-extrabold text-ink">Live letterhead preview</p>
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">A4 · 210×297mm</span>
            </div>
            <div className="overflow-hidden rounded-2xl border border-line bg-[#e8ebf2] p-3">
              <ScaledDocPreview
                naturalWidth={PREVIEW_PAGES.letter.width}
                naturalHeight={PREVIEW_PAGES.letter.height}
                frameClassName="tpl-preview-paper is-a4"
              >
                <LetterDocument
                  club={club}
                  title={previewTitle}
                  bodyHtml={previewBody}
                  refNo={form.id && club ? letterRef(club.id, form.id) : "SC/—/DRAFT"}
                  dateLabel={formatLetterDate()}
                  facultyName={form.faculty_name}
                  facultyDesignation={form.faculty_designation}
                />
              </ScaledDocPreview>
            </div>
            <p className="text-xs text-muted">
              Merge tags like {"{{event_name}}"} fill from the linked event and faculty fields when you save.
            </p>
            {needsSignature ? (
              <div className="flex flex-col gap-2 rounded-xl border border-amber-200/80 bg-amber-50/80 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[12px] leading-snug text-amber-950">
                  <span className="font-bold">No signature yet.</span> Letters need a president/leader sign-off before sending.
                </p>
                <button
                  type="button"
                  className="shrink-0 text-[12px] font-bold text-primary hover:underline"
                  onClick={() => setSignaturePromptOpen(true)}
                >
                  Add signature
                </button>
              </div>
            ) : null}
          </div>
        </form>
      </Sheet>

      <Sheet
        open={!!previewLetter}
        onClose={() => setPreviewLetter(null)}
        title="Letter preview"
        subtitle={previewLetter ? `${previewLetter.ref || letterRef(club?.id, previewLetter.id)} · ${previewLetter.status}` : undefined}
        wide
        tall
        footer={
          previewLetter ? (
            <div className="flex flex-wrap justify-end gap-2">
                  {canCreate && canEdit(previewLetter.status) ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    const letter = previewLetter;
                    setPreviewLetter(null);
                    openEdit(letter);
                  }}
                >
                  {previewLetter.status === "sent" ? "Modify" : "Edit"}
                </Button>
              ) : null}
              {previewLetter.pdf_url ? (
                <Button href={previewLetter.pdf_url} variant="secondary">
                  Download PDF
                </Button>
              ) : null}
              {canSendOtp && canSend(previewLetter.status) ? (
                <Button onClick={() => send(previewLetter.id)} disabled={sendingId === previewLetter.id}>
                  {previewLetter.status === "sent" ? "Resend OTP" : "Send OTP"}
                </Button>
              ) : null}
            </div>
          ) : null
        }
      >
        {previewLetter ? (
          <div className="overflow-hidden rounded-2xl border border-line bg-[#e8ebf2] p-3">
            <ScaledDocPreview
              naturalWidth={PREVIEW_PAGES.letter.width}
              naturalHeight={PREVIEW_PAGES.letter.height}
              frameClassName="tpl-preview-paper is-a4"
            >
              <LetterDocument
                club={club}
                title={previewLetter.title}
                bodyHtml={previewLetter.body_html}
                refNo={previewLetter.ref || letterRef(club?.id, previewLetter.id)}
                dateLabel={formatLetterDate(previewLetter.created_at)}
                facultyName={previewLetter.faculty_name}
                facultyDesignation={previewLetter.faculty_designation}
                status={previewLetter.status}
              />
            </ScaledDocPreview>
          </div>
        ) : null}
      </Sheet>

      <SignatureRequiredSheet
        open={signaturePromptOpen}
        onClose={() => setSignaturePromptOpen(false)}
        context="letter"
      />
    </>
  );
}
