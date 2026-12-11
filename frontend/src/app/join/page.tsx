"use client";

import Link from "next/link";
import { FormEvent, Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authApi, firstError } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { sitePaths } from "@/lib/site";
import { destinationAfterSession, loginHref } from "@/lib/auth-redirect";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthFallback } from "@/components/auth/AuthFallback";
import { PasswordField } from "@/components/auth/PasswordField";
import { ConsentCheckbox } from "@/components/legal/ConsentCheckbox";
import { Button, Field, Input } from "@/components/ui";

type InviteInfo = {
  type: string;
  role?: string | null;
  club?: { name?: string | null } | null;
};

function JoinForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { token, user, club, roles, permissions, _hasHydrated, setSession, applyClubSwitch, clearSession } =
    useAuthStore();
  const initialCode = params.get("invite") ?? "";
  const [code, setCode] = useState(initialCode);
  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [form, setForm] = useState({ name: "", email: "", password: "", password_confirmation: "" });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(Boolean(initialCode));
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const signedIn = _hasHydrated && Boolean(token);
  const clubName = invite?.club?.name ?? "";
  const asAdmin = invite?.role === "club_admin";
  const joinPath = code ? `${sitePaths.join}?invite=${encodeURIComponent(code)}` : sitePaths.join;

  const loginLink = useMemo(
    () => loginHref({ next: joinPath, mode: asAdmin ? "club" : "student" }),
    [joinPath, asAdmin],
  );

  useEffect(() => {
    if (!code.trim()) {
      setChecking(false);
      setInvite(null);
      return;
    }

    let cancelled = false;
    setChecking(true);
    setError(null);
    authApi
      .validateInvite(code.trim())
      .then((res) => {
        if (cancelled) return;
        const data = res.data;
        if (data.type === "platform_club_onboarding") {
          router.replace(`${sitePaths.onboard}?invite=${encodeURIComponent(code.trim())}`);
          return;
        }
        if (data.type !== "club_member" && data.type !== "event_volunteer") {
          setError("This invite link isn’t for joining a club. Check the link and try again.");
          setInvite(null);
          return;
        }
        setInvite({ type: data.type, role: data.role, club: data.club });
      })
      .catch((err) => {
        if (cancelled) return;
        setInvite(null);
        setError(firstError(err));
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [code, router]);

  function goHome(payload?: { club?: typeof club; roles?: string[]; permissions?: string[] }) {
    router.replace(destinationAfterSession(payload ?? { club, roles, permissions }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!_hasHydrated) return;
    if (!acceptedTerms) {
      setError("Please accept the Terms, Privacy Policy, and Acceptable Use Policy to continue.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      if (token) {
        const res = await authApi.acceptInvite(token, code.trim());
        applyClubSwitch(res.data);
        goHome(res.data);
        return;
      }
      const res = await authApi.joinClub({ ...form, invite_code: code.trim() });
      setSession(res.data);
      goHome(res.data);
    } catch (err) {
      setError(firstError(err));
    } finally {
      setLoading(false);
    }
  }

  async function signOutFirst() {
    if (token) {
      try {
        await authApi.logout(token);
      } catch {
        /* still clear locally */
      }
    }
    clearSession();
  }

  if (!_hasHydrated) {
    return (
      <AuthShell audience="join">
        <p className="text-sm font-semibold text-muted">Loading invite…</p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      audience="join"
      headerAction={
        <Link href={loginLink} className="hover:text-primary">
          Sign in
        </Link>
      }
    >
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">Club invite</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-ink">
        {clubName ? `Join ${clubName}` : "Join a club"}
      </h1>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">
        {asAdmin
          ? "This invite includes Club OS access. Create an account or sign in to accept."
          : "Join as a member. You’ll use student login for tickets and memberships unless an admin later grants Club OS."}
      </p>

      <form onSubmit={onSubmit} className="mt-6 grid gap-4">
        <Field label="Invite code">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
            autoComplete="off"
            spellCheck={false}
            placeholder="Paste the code from your link"
          />
        </Field>

        {checking ? <p className="text-sm font-semibold text-muted">Checking invite…</p> : null}

        {signedIn ? (
          <div className="rounded-xl border border-primary/20 bg-primary-soft px-3.5 py-3.5 text-sm font-medium text-primary">
            <p>
              Signed in as <span className="font-extrabold">{user?.email ?? "this account"}</span>. Accept to add{" "}
              {clubName || "this club"} to your memberships.
            </p>
            <button type="button" className="mt-2 text-[13px] font-bold underline" onClick={signOutFirst}>
              Not you? Sign out
            </button>
          </div>
        ) : (
          <>
            <Field label="Full name">
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
                autoComplete="name"
                placeholder="Priya Sharma"
              />
            </Field>
            <Field label="Email">
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
                autoComplete="email"
                placeholder="you@college.edu"
              />
            </Field>
            <div>
              <label htmlFor="join-password" className="field-label">
                Password
              </label>
              <PasswordField
                id="join-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
                autoComplete="new-password"
                placeholder="At least 8 characters"
              />
            </div>
            <div>
              <label htmlFor="join-password-confirm" className="field-label">
                Confirm password
              </label>
              <PasswordField
                id="join-password-confirm"
                value={form.password_confirmation}
                onChange={(e) => setForm({ ...form, password_confirmation: e.target.value })}
                required
                autoComplete="new-password"
                placeholder="Repeat password"
              />
            </div>
          </>
        )}

        {error ? (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {error}
          </p>
        ) : null}

        <ConsentCheckbox id="join-consent" checked={acceptedTerms} onChange={setAcceptedTerms} />

        <Button
          type="submit"
          loading={loading}
          disabled={loading || checking || !_hasHydrated || !code.trim()}
          className="w-full justify-center"
        >
          {loading ? "Working…" : signedIn ? "Accept invite" : "Create account & join"}
        </Button>
      </form>

      {!signedIn ? (
        <p className="mt-5 text-sm text-muted">
          Already have an account?{" "}
          <Link href={loginLink} className="font-bold text-primary hover:underline">
            Sign in, then return to this invite
          </Link>
        </p>
      ) : null}
    </AuthShell>
  );
}

export default function JoinPage() {
  return (
    <Suspense fallback={<AuthFallback label="Loading invite…" />}>
      <JoinForm />
    </Suspense>
  );
}
