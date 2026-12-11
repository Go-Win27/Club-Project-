import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginChooser } from "@/components/auth/LoginChooser";
import { loginHref } from "@/lib/auth-redirect";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in as a student for tickets, or as a club leader to open Club OS.",
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string | string[]; next?: string | string[] }>;
}) {
  const params = await searchParams;
  const mode = firstParam(params.mode);
  const next = firstParam(params.next);

  if (mode === "club" || mode === "student") {
    redirect(loginHref({ mode, next }));
  }

  return <LoginChooser next={next} />;
}
