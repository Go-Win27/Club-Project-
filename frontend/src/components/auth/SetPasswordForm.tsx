"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authApi, firstError } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { sitePaths } from "@/lib/site";
import { destinationAfterLogin } from "@/lib/auth-redirect";
import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordField } from "@/components/auth/PasswordField";
import { ConsentCheckbox } from "@/components/legal/ConsentCheckbox";
import { Button, Field, Input } from "@/components/ui";

export function SetPasswordForm({
  title,
  subtitle,
  submitLabel,
  mode,
}: {
  title: string;
  subtitle: string;
  submitLabel: string;
  mode: "claim" | "reset";
}) {
  const router = useRouter();
  const params = useSearchParams();
  const setSession = useAuthStore((s) => s.setSession);
  const paramEmail = params.get("email") ?? "";
  const paramToken = params.get("token") ?? "";

  const [email, setEmail] = useState(paramEmail);
  const [token, setToken] = useState(paramToken);
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (mode === "claim" && !acceptedTerms) {
      setError("Please accept the Terms, Privacy Policy, and Acceptable Use Policy to continue.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const payload = {
        email,
        token,
        password,
        password_confirmation: passwordConfirmation,
      };
      const res = mode === "claim" ? await authApi.claimProfile(payload) : await authApi.resetPassword(payload);
      setSession(res.data);
      router.push(destinationAfterLogin(res.data, res.data.club ? "club" : "student"));
    } catch (err) {
      setError(firstError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell audience="account">
      <h1 className="text-3xl font-extrabold tracking-tight text-ink">{title}</h1>
      <p className="mt-1.5 text-sm text-muted">{paramEmail ? `${subtitle} for ${paramEmail}` : subtitle}</p>

      <form onSubmit={onSubmit} className="mt-6 grid gap-4">
        <Field label="Email Address">
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            placeholder="you@college.edu"
          />
        </Field>

        {!paramToken ? (
          <Field label="Security code from email">
            <Input
              className="font-mono text-xs"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste the code from your email"
              required
            />
          </Field>
        ) : null}

        <Field label="New password" hint="At least 8 characters.">
          <PasswordField
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="••••••••"
          />
        </Field>
        <Field label="Confirm password">
          <PasswordField
            value={passwordConfirmation}
            onChange={(e) => setPasswordConfirmation(e.target.value)}
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="••••••••"
          />
        </Field>

        {error ? (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {error}
          </p>
        ) : null}

        {mode === "claim" ? (
          <ConsentCheckbox id="claim-consent" checked={acceptedTerms} onChange={setAcceptedTerms} />
        ) : null}

        <Button type="submit" loading={loading} disabled={loading} className="w-full justify-center">
          {loading ? "Saving..." : submitLabel}
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted">
        Already have a password?{" "}
        <Link href={sitePaths.login} className="font-bold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
