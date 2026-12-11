"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ApiError, authApi } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { sitePaths } from "@/lib/site";
import { AuthShell, type AuthStep } from "@/components/auth/AuthShell";
import { PasswordField } from "@/components/auth/PasswordField";
import { ConsentCheckbox } from "@/components/legal/ConsentCheckbox";
import { Button, Field, Input } from "@/components/ui";

type Step = "invite" | "you" | "club";

const STEPS: Step[] = ["invite", "you", "club"];

const stepCopy: Record<Step, { title: string; body: string; cta: string; panelTitle: string; panelBody: string }> = {
  invite: {
    title: "Enter your invite",
    body: "Campus club workspaces are invite-only. Paste the code from your invite link to continue.",
    cta: "Continue",
    panelTitle: "Invite unlocked = instant access",
    panelBody: "No waiting list. A valid invite opens your club workspace right away.",
  },
  you: {
    title: "Create your account",
    body: "You’ll be the club owner. Just a name, email, and password — nothing else.",
    cta: "Continue",
    panelTitle: "You become the club owner",
    panelBody: "Manage events, team, and settings from day one — roles can be shared later.",
  },
  club: {
    title: "Name your club",
    body: "Add your club and college. You can polish the rest from the dashboard.",
    cta: "Open workspace",
    panelTitle: "Ready in under a minute",
    panelBody: "Land in Club OS and publish your first event when you’re ready.",
  },
};

function stepsFor(step: Step, inviteReady: boolean): AuthStep[] {
  const index = STEPS.indexOf(step);
  return [
    { id: "invite", label: "Unlock invite", state: inviteReady && step !== "invite" ? "done" : step === "invite" ? "current" : "todo" },
    { id: "you", label: "Your account", state: index > 1 ? "done" : step === "you" ? "current" : "todo" },
    { id: "club", label: "Club workspace", state: step === "club" ? "current" : "todo" },
  ];
}

export default function OnboardForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setSession = useAuthStore((s) => s.setSession);
  const reduceMotion = useReducedMotion();

  const urlInvite = useMemo(() => (searchParams.get("invite") ?? "").trim(), [searchParams]);

  const [step, setStep] = useState<Step>("invite");
  const [inviteCode, setInviteCode] = useState(urlInvite);
  const [inviteLabel, setInviteLabel] = useState<string | null>(null);
  const [inviteReady, setInviteReady] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [clubName, setClubName] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setInviteCode(urlInvite);
    setInviteReady(false);
    setInviteLabel(null);
    setStep("invite");
    setError(null);
  }, [urlInvite]);

  // Auto-verify when the link already includes ?invite=
  useEffect(() => {
    const code = urlInvite.trim();
    if (!code) return;

    let cancelled = false;
    setLoading(true);
    setError(null);

    authApi
      .validateInvite(code)
      .then((res) => {
        if (cancelled) return;
        setInviteCode(res.data.code);
        setInviteLabel(res.data.label);
        setInviteReady(true);
        setStep("you");
      })
      .catch((err) => {
        if (cancelled) return;
        setInviteReady(false);
        setInviteLabel(null);
        if (err instanceof ApiError) {
          const first = err.errors ? Object.values(err.errors)[0]?.[0] : null;
          setError(first ?? err.message);
        } else {
          setError("Couldn’t verify that invite. Try again.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [urlInvite]);

  async function unlockInvite() {
    const code = inviteCode.trim();
    if (!code) {
      setError("Enter your invite code to continue.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await authApi.validateInvite(code);
      setInviteCode(res.data.code);
      setInviteLabel(res.data.label);
      setInviteReady(true);
      setStep("you");
    } catch (err) {
      setInviteReady(false);
      setInviteLabel(null);
      if (err instanceof ApiError) {
        const first = err.errors ? Object.values(err.errors)[0]?.[0] : null;
        setError(first ?? err.message);
      } else {
        setError("Couldn’t verify that invite. Try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  function continueFromYou() {
    setError(null);
    if (!name.trim()) {
      setError("Add your name to continue.");
      return;
    }
    if (!email.trim()) {
      setError("Add your email to continue.");
      return;
    }
    if (password.length < 8) {
      setError("Password needs at least 8 characters.");
      return;
    }
    if (!acceptedTerms) {
      setError("Please accept the Terms, Privacy Policy, and Acceptable Use Policy to continue.");
      return;
    }
    setStep("club");
  }

  async function createWorkspace() {
    if (!acceptedTerms) {
      setError("Please accept the Terms, Privacy Policy, and Acceptable Use Policy to continue.");
      setStep("you");
      return;
    }
    if (!clubName.trim()) {
      setError("Give your club a name.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await authApi.registerClub({
        invite_code: inviteCode.trim(),
        name: name.trim(),
        email: email.trim(),
        password,
        password_confirmation: password,
        club_name: clubName.trim(),
        college_name: collegeName.trim(),
      });
      setSession(res.data);
      router.push(sitePaths.dashboard);
    } catch (err) {
      if (err instanceof ApiError) {
        const first = err.errors ? Object.values(err.errors)[0]?.[0] : null;
        setError(first ?? err.message);
        if (err.errors?.email || err.errors?.password || err.errors?.name) {
          setStep("you");
        } else if (err.errors?.invite_code || err.code === "INVITE_INVALID") {
          setInviteReady(false);
          setInviteLabel(null);
          setStep("invite");
        }
      } else {
        setError("Unable to create your workspace right now.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (step === "invite") {
      await unlockInvite();
      return;
    }
    if (step === "you") {
      continueFromYou();
      return;
    }
    await createWorkspace();
  }

  function goBack() {
    setError(null);
    if (step === "club") {
      setStep("you");
      return;
    }
    if (step === "you") {
      setInviteReady(false);
      setInviteLabel(null);
      setStep("invite");
    }
  }

  function editInvite() {
    setError(null);
    setInviteReady(false);
    setInviteLabel(null);
    setStep("invite");
  }

  const copy = stepCopy[step];
  const canGoBack = step !== "invite";

  return (
    <AuthShell
      audience="onboard"
      title={copy.panelTitle}
      body={copy.panelBody}
      steps={stepsFor(step, inviteReady)}
      headerAction={
        <Link href={sitePaths.loginClub} className="hover:text-primary">
          Club OS login
        </Link>
      }
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            Step {STEPS.indexOf(step) + 1} of 3
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">{copy.title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">{copy.body}</p>

          {inviteReady && step !== "invite" ? (
            <button
              type="button"
              onClick={editInvite}
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary transition hover:bg-primary/15"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              {inviteLabel || inviteCode}
              <span className="font-semibold text-primary/70">· Change</span>
            </button>
          ) : null}

          <form onSubmit={onSubmit} className="mt-7 grid gap-4">
            {step === "invite" ? (
              <Field label="Invite code" hint="Enter a valid invite code to onboard your club.">
                <Input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => {
                    setInviteCode(e.target.value);
                    setInviteReady(false);
                    setInviteLabel(null);
                  }}
                  autoFocus
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Paste your invite code"
                  required
                  className="font-semibold tracking-wide"
                />
              </Field>
            ) : null}

            {step === "you" ? (
              <>
                <Field label="Your name">
                  <Input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoFocus
                    autoComplete="name"
                    placeholder="Priya Sharma"
                    required
                  />
                </Field>
                <Field label="Work email">
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="you@college.edu"
                    required
                  />
                </Field>
                <Field label="Password" hint="At least 8 characters.">
                  <PasswordField
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    minLength={8}
                    required
                  />
                </Field>
                <ConsentCheckbox
                  id="onboard-consent"
                  checked={acceptedTerms}
                  onChange={setAcceptedTerms}
                  error={null}
                />
              </>
            ) : null}

            {step === "club" ? (
              <>
                <Field label="Club name">
                  <Input
                    type="text"
                    value={clubName}
                    onChange={(e) => setClubName(e.target.value)}
                    autoFocus
                    placeholder="Robotics Club"
                    required
                  />
                </Field>
                <Field label="College" hint="Optional — you can add this later.">
                  <Input
                    type="text"
                    value={collegeName}
                    onChange={(e) => setCollegeName(e.target.value)}
                    placeholder="Your college or campus"
                  />
                </Field>
                <p className="text-xs leading-relaxed text-muted">
                  Opening a workspace confirms you accepted our Terms, Privacy Policy, and Acceptable
                  Use Policy on the previous step. Club admins remain responsible for lawful event
                  data collection.
                </p>
              </>
            ) : null}

            {error ? (
              <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                {error}
              </p>
            ) : null}

            <div className="flex items-center gap-3 pt-1">
              {canGoBack ? (
                <Button type="button" variant="secondary" size="lg" onClick={goBack} disabled={loading}>
                  Back
                </Button>
              ) : null}
              <Button type="submit" size="lg" loading={loading} disabled={loading} className="flex-1 justify-center">
                {loading
                  ? step === "club"
                    ? "Opening workspace…"
                    : step === "invite"
                      ? "Checking invite…"
                      : "Continuing…"
                  : copy.cta}
              </Button>
            </div>
          </form>
        </motion.div>
      </AnimatePresence>
    </AuthShell>
  );
}
