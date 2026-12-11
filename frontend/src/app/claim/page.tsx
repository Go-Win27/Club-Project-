import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFallback } from "@/components/auth/AuthFallback";
import { SetPasswordForm } from "@/components/auth/SetPasswordForm";

export const metadata: Metadata = {
  title: "Claim your account",
  description: "Set a password after registering for an event, then sign in for tickets on SkillCrunch Campus.",
};

export default function ClaimPage() {
  return (
    <Suspense fallback={<AuthFallback label="Loading account claim…" />}>
      <SetPasswordForm
        mode="claim"
        title="Claim your student account"
        subtitle="Set a password after registering for an event, then use student sign in for tickets"
        submitLabel="Set password & continue"
      />
    </Suspense>
  );
}
