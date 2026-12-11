import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthFallback } from "@/components/auth/AuthFallback";
import OnboardForm from "./onboard-form";

export const metadata: Metadata = {
  title: "Onboard your club",
  description: "Create a SkillCrunch Campus club workspace with an invite — owner account, club name, then Club OS.",
};

export default function OnboardPage() {
  return (
    <Suspense fallback={<AuthFallback label="Loading onboarding…" />}>
      <OnboardForm />
    </Suspense>
  );
}
