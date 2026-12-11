"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { api, firstError, type ApiSuccess } from "@/lib/api";
import { legalEntity } from "@/lib/legal";
import {
  detectVisitorCountryIso,
  phoneCountryByIso,
  toE164,
  validateNationalPhone,
} from "@/lib/phone-countries";
import { sitePaths } from "@/lib/site";
import { ConsentCheckbox } from "@/components/legal/ConsentCheckbox";
import { PhoneCountryField } from "@/components/partnership/PhoneCountryField";
import { Button, Field, Input } from "@/components/ui";
import { cn } from "@/lib/cn";

type FormState = {
  name: string;
  email: string;
  nationalPhone: string;
  club_name: string;
  college_name: string;
  social_url: string;
  website: string;
};

type FieldKey = keyof FormState | "phone" | "consent";

const empty: FormState = {
  name: "",
  email: "",
  nationalPhone: "",
  club_name: "",
  college_name: "",
  social_url: "",
  website: "",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;
const NAME_RE = /^[\p{L}][\p{L}\s.'’-]*$/u;
const URL_RE = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

const fieldInputClass =
  "h-12 min-h-12 rounded-xl border-line bg-white px-4 text-[15px] shadow-sm placeholder:text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15";

function sanitizeName(value: string) {
  return value.replace(/[^\p{L}\s.'’-]/gu, "").slice(0, 120);
}

function validateForm(
  form: FormState,
  countryIso: string,
  accepted: boolean,
): Partial<Record<FieldKey, string>> {
  const errors: Partial<Record<FieldKey, string>> = {};
  const country = phoneCountryByIso(countryIso);

  const name = form.name.trim();
  if (!name) errors.name = "Enter your full name.";
  else if (name.length < 2) errors.name = "Name is too short.";
  else if (!NAME_RE.test(name)) errors.name = "Use letters in your name.";

  const email = form.email.trim();
  if (!email) errors.email = "Enter your email.";
  else if (!EMAIL_RE.test(email) || email.length > 190) errors.email = "Enter a valid email address.";

  const phoneError = validateNationalPhone(country, form.nationalPhone);
  if (phoneError) errors.phone = phoneError;

  const club = form.club_name.trim();
  if (!club) errors.club_name = "Enter your club name.";
  else if (club.length < 2) errors.club_name = "Club name is too short.";
  else if (club.length > 160) errors.club_name = "Club name is too long.";

  const college = form.college_name.trim();
  if (!college) errors.college_name = "Enter your college or campus.";
  else if (college.length < 2) errors.college_name = "College name is too short.";
  else if (college.length > 190) errors.college_name = "College name is too long.";

  const social = form.social_url.trim();
  if (social) {
    if (social.length > 500) errors.social_url = "Link is too long.";
    else if (!URL_RE.test(social)) errors.social_url = "Enter a full URL starting with https://";
  }

  if (!accepted) errors.consent = "Please accept the terms to continue.";

  return errors;
}

export function PartnershipRequestForm() {
  const [form, setForm] = useState<FormState>(empty);
  const [countryIso, setCountryIso] = useState("IN");
  const [accepted, setAccepted] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();
  const panelRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const formTopRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    setCountryIso(detectVisitorCountryIso());
  }, []);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    const errorKey: FieldKey = key === "nationalPhone" ? "phone" : key;
    setFieldErrors((prev) => {
      if (!prev[errorKey]) return prev;
      const next = { ...prev };
      delete next[errorKey];
      return next;
    });
  }

  useEffect(() => {
    if (!done) return;
    const panel = panelRef.current;
    if (!panel) return;

    requestAnimationFrame(() => {
      panel.focus({ preventScroll: true });
      panel.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, [done]);

  useEffect(() => {
    if (!error || done) return;
    errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [error, done]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const nextErrors = validateForm(form, countryIso, accepted);
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      requestAnimationFrame(() => {
        const firstInvalid = formTopRef.current?.querySelector<HTMLElement>("[aria-invalid='true']");
        (firstInvalid ?? formTopRef.current)?.scrollIntoView({ behavior: "smooth", block: "center" });
        firstInvalid?.focus();
      });
      return;
    }

    const country = phoneCountryByIso(countryIso);
    const phone = toE164(country, form.nationalPhone);

    startTransition(async () => {
      try {
        const social = form.social_url.trim();
        await api<ApiSuccess<{ id: number; status: string }>>("/public/partnership-requests", {
          method: "POST",
          body: JSON.stringify({
            name: form.name.trim(),
            email: form.email.trim(),
            phone,
            club_name: form.club_name.trim(),
            college_name: form.college_name.trim(),
            social_url: social || null,
            website: form.website,
          }),
        });
        setDone(true);
      } catch (err) {
        setError(firstError(err) || "Could not send your request. Try again.");
      }
    });
  }

  if (done) {
    return (
      <div
        ref={panelRef}
        tabIndex={-1}
        aria-live="polite"
        className="w-full scroll-mt-24 rounded-2xl border border-line bg-surface px-5 py-10 text-center outline-none sm:px-10 sm:py-12"
      >
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-success">Request received</p>
        <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">We&apos;ll be in touch</h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted sm:text-[15px]">
          Thanks for applying. A confirmation is on its way to your email. Our partnerships team
          reviews requests at{" "}
          <a href={`mailto:${legalEntity.contacts.partnership}`} className="font-semibold text-primary">
            {legalEntity.contacts.partnership}
          </a>{" "}
          and will send an onboard invite when you&apos;re approved.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-2.5">
          <Button href={sitePaths.home}>Back home</Button>
          <Button href={sitePaths.support} variant="secondary">
            Support
          </Button>
        </div>
      </div>
    );
  }

  const formError = error || fieldErrors.consent || null;

  return (
    <form
      ref={formTopRef}
      onSubmit={onSubmit}
      noValidate
      className="relative w-full space-y-5 rounded-2xl border border-line bg-surface px-5 py-7 shadow-sm sm:px-8 sm:py-9"
    >
      <div className="border-b border-line pb-5">
        <h2 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">Request access</h2>
        <p className="mt-1.5 text-sm text-muted sm:text-[15px]">
          Takes about a minute. We&apos;ll email next steps to you and{" "}
          {legalEntity.contacts.partnership}.
        </p>
      </div>

      <div className="grid gap-5">
        <Field label="Your name" required error={fieldErrors.name}>
          <Input
            value={form.name}
            onChange={(e) => set("name", sanitizeName(e.target.value))}
            autoComplete="name"
            required
            placeholder="Priya Sharma"
            maxLength={120}
            aria-invalid={Boolean(fieldErrors.name) || undefined}
            className={cn(fieldInputClass, fieldErrors.name && "border-danger")}
          />
        </Field>

        <Field label="Email" required error={fieldErrors.email}>
          <Input
            type="email"
            value={form.email}
            onChange={(e) => set("email", e.target.value.slice(0, 190))}
            autoComplete="email"
            required
            placeholder="you@college.edu"
            maxLength={190}
            aria-invalid={Boolean(fieldErrors.email) || undefined}
            className={cn(fieldInputClass, fieldErrors.email && "border-danger")}
          />
        </Field>

        <Field label="Phone" required error={fieldErrors.phone}>
          <PhoneCountryField
            countryIso={countryIso}
            nationalNumber={form.nationalPhone}
            onCountryChange={(iso) => {
              setCountryIso(iso);
              setFieldErrors((prev) => {
                if (!prev.phone) return prev;
                const next = { ...prev };
                delete next.phone;
                return next;
              });
            }}
            onNationalChange={(national) => set("nationalPhone", national)}
            invalid={Boolean(fieldErrors.phone)}
            disabled={pending}
          />
        </Field>

        <Field label="Club name" required error={fieldErrors.club_name}>
          <Input
            value={form.club_name}
            onChange={(e) => set("club_name", e.target.value.slice(0, 160))}
            required
            placeholder="Robotics Club"
            maxLength={160}
            aria-invalid={Boolean(fieldErrors.club_name) || undefined}
            className={cn(fieldInputClass, fieldErrors.club_name && "border-danger")}
          />
        </Field>

        <Field label="College / campus" required error={fieldErrors.college_name}>
          <Input
            value={form.college_name}
            onChange={(e) => set("college_name", e.target.value.slice(0, 190))}
            required
            placeholder="NIT Trichy"
            maxLength={190}
            aria-invalid={Boolean(fieldErrors.college_name) || undefined}
            className={cn(fieldInputClass, fieldErrors.college_name && "border-danger")}
          />
        </Field>

        <Field
          label="Social link"
          required={false}
          error={fieldErrors.social_url}
          hint="Instagram, LinkedIn, or club website — optional"
        >
          <Input
            type="url"
            value={form.social_url}
            onChange={(e) => set("social_url", e.target.value.slice(0, 500))}
            placeholder="https://"
            inputMode="url"
            maxLength={500}
            aria-invalid={Boolean(fieldErrors.social_url) || undefined}
            className={cn(fieldInputClass, fieldErrors.social_url && "border-danger")}
          />
        </Field>
      </div>

      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0" aria-hidden>
        <label>
          Website
          <input
            tabIndex={-1}
            autoComplete="off"
            value={form.website}
            onChange={(e) => set("website", e.target.value)}
          />
        </label>
      </div>

      <div className="space-y-4 border-t border-line pt-5">
        <ConsentCheckbox
          checked={accepted}
          onChange={(v) => {
            setAccepted(v);
            setFieldErrors((prev) => {
              if (!prev.consent) return prev;
              const next = { ...prev };
              delete next.consent;
              return next;
            });
          }}
          id="partnership-consent"
        />

        {formError ? (
          <p
            ref={errorRef}
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-semibold text-danger"
          >
            {formError}
          </p>
        ) : null}

        <Button type="submit" disabled={pending} className={cn("w-full", "h-12 min-h-12 text-[15px]")}>
          {pending ? "Sending…" : "Submit partnership request"}
        </Button>

        <p className="text-center text-[13px] text-muted">
          Already invited?{" "}
          <Link href={sitePaths.onboard} className="font-semibold text-primary hover:underline">
            Continue to onboard
          </Link>
        </p>
      </div>
    </form>
  );
}
