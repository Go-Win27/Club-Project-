"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ApiError, authApi } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { onboardPath, sitePaths } from "@/lib/site";
import { destinationAfterLogin, loginHref, safeAppPath } from "@/lib/auth-redirect";
import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button, Field, Input } from "@/components/ui";

export function LoginForm({ mode }: { mode: "student" | "club" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeAppPath(searchParams.get("next"));

  const { token, club, roles, permissions, _hasHydrated, setSession } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!_hasHydrated || !token) return;
    router.replace(nextPath ?? destinationAfterLogin({ club, roles, permissions }, mode));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [_hasHydrated, token, club?.id, roles, permissions, mode, nextPath, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await authApi.login({ email, password, login_type: mode });
      setSession(res.data);
      router.push(nextPath ?? destinationAfterLogin(res.data, mode));
    } catch (err) {
      if (err instanceof ApiError) {
        const first = err.errors ? Object.values(err.errors)[0]?.[0] : null;
        setError(first ?? err.message);
      } else {
        setError("Unable to log in right now. Please check your credentials.");
      }
    } finally {
      setLoading(false);
    }
  }

  const isClub = mode === "club";

  return (
    <AuthShell audience={mode}>
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
        {isClub ? "Club OS" : "Student"}
      </p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
        {isClub ? "Sign in to Club OS" : "Sign in for tickets"}
      </h1>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">
        {nextPath
          ? "After you sign in, we’ll take you back where you left off."
          : isClub
            ? "For owners, admins, and staff who were given Club OS access."
            : "View your tickets, QR passes, and club memberships."}
      </p>

      <form onSubmit={onSubmit} className="mt-7 grid gap-4">
        <Field label="Email">
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            placeholder={isClub ? "leader@club.edu" : "student@college.edu"}
          />
        </Field>
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <label htmlFor={`${mode}-password`} className="field-label !mb-0">
              Password
            </label>
            <Link href={sitePaths.forgotPassword} className="text-[13px] font-semibold text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <PasswordField
            id={`${mode}-password`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            placeholder="••••••••"
          />
        </div>

        {error ? (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {error}
          </p>
        ) : null}

        <Button type="submit" loading={loading} disabled={loading} className="w-full justify-center">
          {loading ? "Signing in..." : isClub ? "Sign in to Club OS" : "Sign in"}
        </Button>
      </form>

      <div className="mt-6 space-y-2 text-sm text-muted">
        {isClub ? (
          <>
            <p>
              Have an invite?{" "}
              <Link href={onboardPath()} className="font-bold text-primary hover:underline">
                Start your club
              </Link>
            </p>
            <p>
              Looking for tickets?{" "}
              <Link href={loginHref({ next: nextPath ?? undefined, mode: "student" })} className="font-bold text-primary hover:underline">
                Student sign in
              </Link>
            </p>
          </>
        ) : (
          <>
            <p>
              Registered for an event?{" "}
              <Link href={sitePaths.claim} className="font-bold text-primary hover:underline">
                Claim your account
              </Link>
            </p>
            <p>
              Club leader?{" "}
              <Link href={loginHref({ next: nextPath ?? undefined, mode: "club" })} className="font-bold text-primary hover:underline">
                Sign in to Club OS
              </Link>
            </p>
          </>
        )}
      </div>
    </AuthShell>
  );
}
