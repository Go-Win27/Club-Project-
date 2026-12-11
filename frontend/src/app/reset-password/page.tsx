import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFallback } from "@/components/auth/AuthFallback";
import { SetPasswordForm } from "@/components/auth/SetPasswordForm";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Set a new SkillCrunch Campus password, then continue to student tickets or Club OS.",
};

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<AuthFallback label="Loading password reset…" />}>
      <SetPasswordForm
        mode="reset"
        title="Set a new password"
        subtitle="Choose a password, then continue to tickets or Club OS based on your role"
        submitLabel="Save password & continue"
      />
    </Suspense>
  );
}
