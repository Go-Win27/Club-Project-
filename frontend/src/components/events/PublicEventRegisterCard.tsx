"use client";

import { FormEvent, useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { firstError, publicApi, type EventItem, type FormField, type TicketType } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { CheckRow, ChoiceSelect, Field, Input, Textarea } from "@/components/ui/Field";
import { ConsentCheckbox } from "@/components/legal/ConsentCheckbox";
import { IconCheck } from "@/components/icons";
import { sitePaths } from "@/lib/site";
import Link from "next/link";

export function PublicEventRegisterCard({
  event,
  inviteCode,
  preview = false,
  open,
  onClose,
}: {
  event: EventItem;
  inviteCode?: string | null;
  preview?: boolean;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const formId = useId();
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const hydrated = useAuthStore((s) => s._hasHydrated);
  const tickets = event.ticket_types ?? [];
  const registrationOpen = preview || Boolean(event.registration_open);
  const locked = preview || !event.registration_open;
  const isLoggedIn = hydrated && Boolean(token && user);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    college: "",
    ticket_type_id: String(tickets[0]?.id ?? ""),
    request_club_membership: false,
  });
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  // Snapshot of profile fields that were already filled when auth hydrated.
  // Inputs stay visible for missing fields until submit — never hide after the first keystroke.
  const [prefilledFromProfile, setPrefilledFromProfile] = useState({
    name: false,
    email: false,
    phone: false,
    college: false,
  });

  function clearError(key: string) {
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function updateField(key: "name" | "email" | "phone" | "college", value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    clearError(key);
  }

  function updateAnswer(key: string, value: string) {
    setAnswers((current) => ({ ...current, [key]: value }));
    clearError(`field-${key}`);
  }

  useEffect(() => {
    setForm((current) => {
      if (current.ticket_type_id) return current;
      const first = event.ticket_types?.[0];
      return first ? { ...current, ticket_type_id: String(first.id) } : current;
    });
  }, [event.ticket_types]);

  useEffect(() => {
    if (!hydrated || !user || preview) return;
    const profileName = (user.name || "").trim();
    const profileEmail = (user.email || "").trim();
    const profilePhone = user.phone ? sanitizePhone(user.phone).trim() : "";
    const profileCollege = (user.college_name || "").trim();
    setForm((current) => ({
      ...current,
      name: current.name || profileName,
      email: current.email || profileEmail,
      phone: current.phone || profilePhone,
      college: current.college || profileCollege,
    }));
    setPrefilledFromProfile({
      name: Boolean(profileName),
      email: Boolean(profileEmail),
      phone: Boolean(profilePhone),
      college: Boolean(profileCollege),
    });
  }, [hydrated, preview, user]);

  useEffect(() => {
    if (!open) {
      setError(null);
      setNotice(null);
      setFieldErrors({});
    }
  }, [open]);

  const selectedTicket = tickets.find((ticket) => String(ticket.id) === form.ticket_type_id) ?? tickets[0];
  const remaining = event.remaining_capacity ?? event.capacity ?? null;
  const confirmed = event.confirmed_count ?? 0;
  const takenPct =
    event.capacity && event.capacity > 0 ? Math.min(100, Math.round((confirmed / event.capacity) * 100)) : null;

  const showNameInput = !isLoggedIn || !prefilledFromProfile.name;
  const showEmailInput = !isLoggedIn || !prefilledFromProfile.email;
  const showPhoneInput = !isLoggedIn || !prefilledFromProfile.phone;
  const showCollegeInput = !isLoggedIn || !prefilledFromProfile.college;
  const showDetailsSection = showNameInput || showEmailInput || showPhoneInput || showCollegeInput;
  const filledSummaryParts = [
    prefilledFromProfile.name ? form.name.trim() || null : null,
    prefilledFromProfile.email ? form.email.trim() || null : null,
    prefilledFromProfile.phone ? form.phone.trim() || null : null,
    prefilledFromProfile.college ? form.college.trim() || null : null,
  ].filter(Boolean) as string[];
  const showLoggedInSummary = isLoggedIn && filledSummaryParts.length > 0;

  async function register(e: FormEvent) {
    e.preventDefault();
    if (preview || !event.registration_open) return;
    const nextErrors = validateDetails(form, answers, event.form_fields ?? []);
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    if (!acceptedTerms) {
      setError("Please agree to the Terms and Privacy Policy to register.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await publicApi.register(event.slug, {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || null,
        college: form.college.trim() || null,
        ticket_type_id: form.ticket_type_id ? Number(form.ticket_type_id) : null,
        custom_answers: answers,
        request_club_membership: form.request_club_membership,
        invite_code: inviteCode || undefined,
      });
      if (res.data?.ticket_code) {
        onClose();
        router.push(`/t/${res.data.ticket_code}`);
      } else {
        setNotice(res.message ?? "Registered successfully. Check your email for the ticket.");
      }
    } catch (err) {
      const message = firstError(err);
      setError(message || "Registration failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const submitLabel = submitting
    ? "Registering…"
    : !event.registration_open && !preview
      ? "Registration closed"
      : preview
        ? "Register"
        : selectedTicket
          ? selectedTicket.is_free
            ? "Register"
            : `Register · ₹${selectedTicket.price ?? 0}`
          : "Register";

  return (
    <Sheet
      open={open}
      onClose={() => {
        if (!submitting) onClose();
      }}
      busy={submitting}
      wide
      tall
      title={preview ? "Register" : registrationOpen ? "Register" : "Registration closed"}
      subtitle={event.title || undefined}
      className="sm:min-h-[min(78dvh,680px)]"
      footer={
        <div className="grid gap-2.5">
          <Button
            type="submit"
            form={formId}
            loading={submitting}
            disabled={locked || submitting}
            size="lg"
            className="w-full justify-center"
          >
            {submitLabel}
          </Button>
          <p className="text-center text-xs leading-relaxed text-muted">
            {preview ? (
              "Not taking signups yet"
            ) : (
              <>
                Ticket is emailed to you ·{" "}
                <Link href={sitePaths.privacy} className="font-semibold text-primary hover:underline">
                  Privacy
                </Link>
              </>
            )}
          </p>
        </div>
      }
    >
      <form id={formId} onSubmit={register} className="grid min-w-0 gap-4 sm:gap-5" noValidate>
        {takenPct != null && event.capacity ? (
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-xs font-semibold">
              <span className="text-ink">{remaining != null ? `${remaining} seats left` : `${event.capacity} seats`}</span>
              <span className="text-muted">
                {confirmed}/{event.capacity}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-line">
              <div
                className={cn("h-full rounded-full", remaining === 0 ? "bg-danger" : "bg-primary")}
                style={{ width: `${takenPct}%` }}
              />
            </div>
          </div>
        ) : null}

        {inviteCode && !preview ? (
          <p className="rounded-xl border border-primary/20 bg-primary-soft px-3.5 py-2.5 text-sm font-semibold text-primary">
            You’re registering with an invite link.
          </p>
        ) : null}

        {!event.registration_open && !preview ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-semibold text-red-700">
            Registration is closed for this event.
          </div>
        ) : null}

        {!isLoggedIn && !preview ? (
          <p className="rounded-xl border border-line bg-canvas/70 px-3.5 py-2.5 text-sm text-muted">
            <Link href={sitePaths.loginStudent} className="font-semibold text-primary hover:underline">
              Log in
            </Link>{" "}
            for faster registration.
          </p>
        ) : null}

        {tickets.length > 1 ? (
          <fieldset className="min-w-0" disabled={locked}>
            <div className="mb-2.5 flex items-end justify-between gap-3">
              <h3 className="text-[15px] font-bold tracking-tight text-ink">Ticket</h3>
              <p className="text-[11px] font-medium text-muted">Choose one</p>
            </div>
            <div className="grid gap-2" role="radiogroup" aria-label="Ticket type">
              {tickets.map((ticket) => {
                const selected = String(ticket.id) === form.ticket_type_id;
                return (
                  <label
                    key={ticket.id}
                    className={cn(
                      "group relative flex cursor-pointer items-start gap-3 rounded-2xl border px-3.5 py-3 transition-[border-color,background-color,box-shadow]",
                      selected
                        ? "border-primary bg-primary-soft/80 shadow-[0_0_0_1px_color-mix(in_srgb,var(--primary)_35%,transparent)]"
                        : "border-line bg-white hover:border-primary/35 hover:bg-canvas/80",
                      locked && "cursor-default hover:border-line hover:bg-white",
                    )}
                  >
                    <input
                      type="radio"
                      name="ticket_type"
                      className="sr-only"
                      checked={selected}
                      disabled={locked}
                      onChange={() => setForm((current) => ({ ...current, ticket_type_id: String(ticket.id) }))}
                    />
                    <span
                      aria-hidden
                      className={cn(
                        "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                        selected
                          ? "border-primary bg-primary text-white"
                          : "border-line bg-white text-transparent group-hover:border-primary/40",
                      )}
                    >
                      <IconCheck size={12} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-3">
                        <span className="min-w-0">
                          <span className={cn("block text-sm font-bold tracking-tight", selected ? "text-primary" : "text-ink")}>
                            {ticket.name}
                          </span>
                          {ticket.description ? (
                            <span className="mt-1 block text-[12px] leading-snug text-muted sm:text-[13px]">
                              {ticket.description}
                            </span>
                          ) : null}
                        </span>
                        <TicketPriceBadge ticket={ticket} emphasized={selected} />
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ) : selectedTicket ? (
          <div className="rounded-2xl border border-line bg-white px-3.5 py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">Your ticket</p>
                <p className="mt-1 truncate text-sm font-bold tracking-tight text-ink">{selectedTicket.name}</p>
                {selectedTicket.description ? (
                  <p className="mt-1 text-[12px] leading-snug text-muted sm:text-[13px]">{selectedTicket.description}</p>
                ) : null}
              </div>
              <TicketPriceBadge ticket={selectedTicket} emphasized />
            </div>
          </div>
        ) : null}

        {showLoggedInSummary ? (
          <div className="rounded-xl border border-line bg-canvas/70 px-3.5 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">Registering as</p>
            <p className="mt-1 text-sm font-semibold text-ink">
              {prefilledFromProfile.name ? form.name.trim() || "Student" : "Student"}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">
              {[
                prefilledFromProfile.email ? form.email.trim() : null,
                prefilledFromProfile.phone ? form.phone.trim() : null,
                prefilledFromProfile.college ? form.college.trim() : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        ) : null}

        {(showDetailsSection || (event.form_fields ?? []).length > 0) && (
          <fieldset className="grid gap-2.5 sm:gap-3" disabled={locked}>
            {showDetailsSection ? (
              <h3 className="text-[15px] font-bold tracking-tight text-ink">
                {isLoggedIn ? "Complete your details" : "Your details"}
              </h3>
            ) : (
              <h3 className="text-[15px] font-bold tracking-tight text-ink">Extra details</h3>
            )}

            {showNameInput ? (
              <Field label="Full name" error={fieldErrors.name}>
                <Input
                  required={event.registration_open && !preview}
                  type="text"
                  inputMode="text"
                  value={form.name}
                  onChange={(e) => updateField("name", sanitizeName(e.target.value))}
                  placeholder="Priya Sharma"
                  autoComplete="name"
                  autoCapitalize="words"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={120}
                  aria-invalid={Boolean(fieldErrors.name) || undefined}
                />
              </Field>
            ) : null}

            {showEmailInput ? (
              <Field label="Email" error={fieldErrors.email}>
                <Input
                  required={event.registration_open && !preview}
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value.replace(/\s/g, ""))}
                  placeholder="you@college.edu"
                  autoComplete="email"
                  inputMode="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={255}
                  aria-invalid={Boolean(fieldErrors.email) || undefined}
                />
              </Field>
            ) : null}

            {showPhoneInput || showCollegeInput ? (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {showPhoneInput ? (
                  <Field label="Phone" error={fieldErrors.phone}>
                    <Input
                      type="tel"
                      inputMode="tel"
                      value={form.phone}
                      onChange={(e) => updateField("phone", sanitizePhone(e.target.value))}
                      placeholder="+91 98765 43210"
                      autoComplete="tel"
                      maxLength={20}
                      aria-invalid={Boolean(fieldErrors.phone) || undefined}
                    />
                  </Field>
                ) : null}
                {showCollegeInput ? (
                  <Field label="College" error={fieldErrors.college}>
                    <Input
                      type="text"
                      inputMode="text"
                      value={form.college}
                      onChange={(e) => updateField("college", e.target.value.slice(0, 160))}
                      placeholder="Your college"
                      autoComplete="organization"
                      autoCapitalize="words"
                      maxLength={160}
                      aria-invalid={Boolean(fieldErrors.college) || undefined}
                    />
                  </Field>
                ) : null}
              </div>
            ) : null}

            {(event.form_fields ?? []).map((field: FormField) => {
              const key = String(field.id);
              const fieldError = fieldErrors[`field-${key}`];
              const live = event.registration_open && !preview;
              return (
                <Field key={field.id} label={field.label} required={field.required || undefined} error={fieldError}>
                  {field.type === "select" && field.options ? (
                    <ChoiceSelect
                      required={live && field.required}
                      value={answers[key] ?? ""}
                      onChange={(next) => updateAnswer(key, next)}
                      options={field.options}
                      disabled={locked}
                      invalid={Boolean(fieldError)}
                    />
                  ) : field.type === "textarea" ? (
                    <Textarea
                      className="min-h-[4.5rem]"
                      required={live && field.required}
                      value={answers[key] ?? ""}
                      onChange={(e) => updateAnswer(key, e.target.value.slice(0, 1000))}
                      maxLength={1000}
                      aria-invalid={Boolean(fieldError) || undefined}
                    />
                  ) : (
                    <Input
                      type={field.type === "number" ? "number" : field.type === "email" ? "email" : "text"}
                      inputMode={field.type === "number" ? "numeric" : field.type === "email" ? "email" : "text"}
                      required={live && field.required}
                      value={answers[key] ?? ""}
                      onChange={(e) =>
                        updateAnswer(
                          key,
                          field.type === "email" ? e.target.value.replace(/\s/g, "") : e.target.value.slice(0, 240),
                        )
                      }
                      maxLength={field.type === "number" ? undefined : 240}
                      aria-invalid={Boolean(fieldError) || undefined}
                    />
                  )}
                </Field>
              );
            })}
          </fieldset>
        )}

        {event.allow_club_membership_request !== false ? (
          <div className="rounded-xl border border-line bg-canvas/70 px-3 py-2">
            <CheckRow
              className="text-[13px] sm:text-sm"
              checked={form.request_club_membership}
              disabled={locked}
              onChange={(request_club_membership) => setForm((current) => ({ ...current, request_club_membership }))}
            >
              Also request to join {event.club?.name || "the club"}
            </CheckRow>
            <p className="mt-1 pl-7 text-xs leading-relaxed text-muted sm:text-[13px]">
              Reviewed separately from your ticket.
            </p>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-semibold text-red-700">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm font-semibold text-emerald-800">
            {notice}
          </p>
        ) : null}

        {!preview ? (
          <ConsentCheckbox id="event-register-consent" compact checked={acceptedTerms} onChange={setAcceptedTerms} />
        ) : null}
      </form>
    </Sheet>
  );
}

function priceLabel(ticket: TicketType) {
  return ticket.is_free ? "Free" : `₹${ticket.price ?? 0}`;
}

function TicketPriceBadge({ ticket, emphasized = false }: { ticket: TicketType; emphasized?: boolean }) {
  const free = ticket.is_free;
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums tracking-tight",
        free
          ? emphasized
            ? "bg-emerald-500/20 text-emerald-800"
            : "bg-emerald-500/12 text-emerald-700"
          : emphasized
            ? "bg-primary text-white"
            : "bg-primary-soft text-primary",
      )}
    >
      {priceLabel(ticket)}
    </span>
  );
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;
const NAME_RE = /^[\p{L}][\p{L}\s.'’-]*$/u;

function sanitizeName(value: string) {
  return value.replace(/[^\p{L}\s.'’-]/gu, "").slice(0, 120);
}

function sanitizePhone(value: string) {
  const plus = value.trim().startsWith("+");
  const rest = value.replace(/[^\d\s\-()]/g, "");
  return `${plus ? "+" : ""}${rest}`.slice(0, 20);
}

function digitCount(phone: string) {
  return phone.replace(/\D/g, "").length;
}

function validateDetails(
  form: { name: string; email: string; phone: string; college: string },
  answers: Record<string, string>,
  fields: FormField[],
) {
  const errors: Record<string, string> = {};
  const name = form.name.trim();
  if (!name) errors.name = "Enter your full name.";
  else if (name.length < 2) errors.name = "Name is too short.";
  else if (!NAME_RE.test(name)) errors.name = "Use letters in your name.";

  const email = form.email.trim();
  if (!email) errors.email = "Enter your email.";
  else if (!EMAIL_RE.test(email)) errors.email = "Enter a valid email address.";

  const phone = form.phone.trim();
  if (phone) {
    const digits = digitCount(phone);
    if (digits < 10 || digits > 15) errors.phone = "Enter a valid 10–15 digit phone number.";
  }

  const college = form.college.trim();
  if (college.length > 160) errors.college = "College name is too long.";

  for (const field of fields) {
    const key = String(field.id);
    const value = (answers[key] ?? "").trim();
    if (field.required && !value) {
      errors[`field-${key}`] = `Enter ${field.label.toLowerCase()}.`;
      continue;
    }
    if (!value) continue;
    if (field.type === "email" && !EMAIL_RE.test(value)) {
      errors[`field-${key}`] = "Enter a valid email address.";
    } else if (field.type === "number" && Number.isNaN(Number(value))) {
      errors[`field-${key}`] = "Enter a number.";
    }
  }

  return errors;
}
