"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { authApi, firstError } from "@/lib/api";
import { sitePaths } from "@/lib/site";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button, Field, Input } from "@/components/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await authApi.forgotPassword(email);
      setSent(true);
    } catch (err) {
      setError(firstError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell audience="account">
      <h1 className="text-3xl font-extrabold tracking-tight text-ink">Forgot password</h1>
      <p className="mt-1.5 text-sm text-muted">
        Enter the email on your account. If it exists, we will send a reset link that expires in 60 minutes.
      </p>

      {sent ? (
        <div className="mt-6 rounded-xl border border-primary/20 bg-primary-soft px-4 py-4 text-sm font-semibold text-primary">
          If an account exists for <span className="text-ink">{email}</span>, we sent a reset link. Check your inbox
          and spam folder.
        </div>
      ) : (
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
          {error ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
              {error}
            </p>
          ) : null}
          <Button type="submit" loading={loading} disabled={loading} className="w-full justify-center">
            {loading ? "Sending..." : "Send reset link"}
          </Button>
        </form>
      )}

      <p className="mt-6 text-sm text-muted">
        Remembered it?{" "}
        <Link href={sitePaths.login} className="font-bold text-primary hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}
