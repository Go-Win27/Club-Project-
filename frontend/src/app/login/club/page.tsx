import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFallback } from "@/components/auth/AuthFallback";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Club OS sign in",
  description: "Sign in to SkillCrunch Campus Club OS to run events, members, and your workspace.",
};

export default function ClubLoginPage() {
  return (
    <Suspense fallback={<AuthFallback label="Loading Club OS sign in…" />}>
      <LoginForm mode="club" />
    </Suspense>
  );
}
