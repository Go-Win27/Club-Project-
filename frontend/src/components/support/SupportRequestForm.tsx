"use client";

import { useState, useTransition, type FormEvent } from "react";
import { api, firstError, type ApiSuccess } from "@/lib/api";
import { Button, Field, Input, Textarea } from "@/components/ui";

export function SupportRequestForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(() => {
      void api<ApiSuccess<{ id: number }>>("/public/support-tickets", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          subject: subject.trim(),
          body: body.trim(),
          website: website || undefined,
        }),
      })
        .then(() => setDone(true))
        .catch((err) => setError(firstError(err)));
    });
  }

  if (done) {
    return (
      <div className="rounded-2xl border border-line bg-canvas p-5">
        <p className="text-lg font-extrabold text-ink">Request received</p>
        <p className="mt-2 text-sm text-muted">
          Thanks — our team will reply by email. You can also reach us at the addresses above.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-line bg-canvas p-5">
      <h2 className="text-lg font-extrabold text-ink">Send a support request</h2>
      <p className="text-sm text-muted">We route these into the Super Admin support inbox.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Your name" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
        </Field>
        <Field label="Email" required>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={255} />
        </Field>
      </div>
      <Field label="Subject" required>
        <Input value={subject} onChange={(e) => setSubject(e.target.value)} required maxLength={200} />
      </Field>
      <Field label="Message" required>
        <Textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={5} maxLength={5000} />
      </Field>
      {/* Honeypot */}
      <div className="hidden" aria-hidden>
        <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </div>
      {error ? <p className="text-sm font-semibold text-danger">{error}</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Submit request"}
      </Button>
    </form>
  );
}
