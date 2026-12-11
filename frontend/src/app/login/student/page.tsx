import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthFallback } from "@/components/auth/AuthFallback";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Student sign in",
  description: "Sign in to your SkillCrunch Campus student account for tickets, QR passes, and memberships.",
};

export default function StudentLoginPage() {
  return (
    <Suspense fallback={<AuthFallback label="Loading student sign in…" />}>
      <LoginForm mode="student" />
    </Suspense>
  );
}
