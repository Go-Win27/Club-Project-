import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { CtaArrow } from "@/components/CtaArrow";
import { IconClubs, IconTickets } from "@/components/icons";
import { loginHref } from "@/lib/auth-redirect";
import { onboardPath, sitePaths } from "@/lib/site";

export function LoginChooser({ next }: { next?: string }) {
  const doors = [
    {
      href: loginHref({ mode: "student", next }),
      icon: IconTickets,
      title: "Student",
      body: "Tickets, QR passes, and club memberships.",
    },
    {
      href: loginHref({ mode: "club", next }),
      icon: IconClubs,
      title: "Club leader",
      body: "Club OS — events, team, and workspace.",
    },
  ] as const;
  return (
    <AuthShell audience="welcome">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Sign in</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">Welcome back</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Student tickets and Club OS are separate doors. Pick the one that matches your account.
      </p>

      <div className="mt-7 grid gap-3">
        {doors.map((door) => {
          const Icon = door.icon;
          return (
            <Link
              key={door.href}
              href={door.href}
              className="group flex items-start gap-4 rounded-2xl border border-line bg-white p-4 shadow-[var(--shadow-sm)] transition hover:border-primary/30 hover:shadow-[var(--shadow-md)]"
            >
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <Icon size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-extrabold text-ink">{door.title}</span>
                <span className="mt-0.5 block text-sm leading-relaxed text-muted">{door.body}</span>
              </span>
              <CtaArrow className="mt-1 h-4 w-4 shrink-0 text-muted transition group-hover:text-primary" />
            </Link>
          );
        })}
      </div>

      <div className="mt-7 space-y-2 text-sm text-muted">
        <p>
          Have an invite?{" "}
          <Link href={onboardPath()} className="font-bold text-primary hover:underline">
            Start your club
          </Link>
        </p>
        <p>
          Registered for an event?{" "}
          <Link href={sitePaths.claim} className="font-bold text-primary hover:underline">
            Claim your student account
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
