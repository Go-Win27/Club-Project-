import type { Metadata } from "next";
import Link from "next/link";
import { PartnershipRequestForm } from "@/components/partnership/PartnershipRequestForm";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { legalEntity } from "@/lib/legal";
import { sitePaths } from "@/lib/site";

export const metadata: Metadata = {
  title: "Partnership",
  description: `Request SkillCrunch Campus access for your college club — reviewed by ${legalEntity.contacts.partnership}.`,
};

export default function PartnershipPage() {
  return (
    <main className="min-h-dvh bg-canvas text-ink">
      <SiteHeader />

      {/* Full-width partnership intro */}
      <section className="relative overflow-hidden border-b border-line">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 90% 70% at 50% -10%, color-mix(in srgb, var(--primary) 16%, transparent), transparent 60%), linear-gradient(180deg, #fff 0%, var(--canvas) 100%)",
          }}
        />
        <div className="relative mx-auto w-full max-w-3xl px-4 py-12 text-center sm:px-6 sm:py-16 md:py-20">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary">Partnership</p>
          <h1 className="mt-4 text-balance text-[2.15rem] font-extrabold leading-[1.12] tracking-tight text-ink sm:text-5xl">
            Bring your campus club onto SkillCrunch Campus
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-pretty text-[15px] leading-relaxed text-muted sm:text-lg">
            Tell us who you are. We review every request, then email a private onboard invite so your
            club can run events, registrations, and certificates in Club OS.
          </p>

          <ul className="mx-auto mt-8 flex max-w-xl flex-col gap-3 text-left text-sm text-muted sm:mt-10 sm:text-[15px]">
            <li className="flex items-start gap-3 rounded-xl bg-surface/70 px-4 py-3 ring-1 ring-line/80">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
              <span>
                Structured handoff to{" "}
                <a href={`mailto:${legalEntity.contacts.partnership}`} className="font-semibold text-primary">
                  {legalEntity.contacts.partnership}
                </a>
              </span>
            </li>
            <li className="flex items-start gap-3 rounded-xl bg-surface/70 px-4 py-3 ring-1 ring-line/80">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
              <span>Single-use invite when you&apos;re approved</span>
            </li>
            <li className="flex items-start gap-3 rounded-xl bg-surface/70 px-4 py-3 ring-1 ring-line/80">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
              <span>
                Finish setup on{" "}
                <Link href={sitePaths.onboard} className="font-semibold text-primary hover:underline">
                  /onboard
                </Link>
              </span>
            </li>
          </ul>

          <p className="mt-8 text-sm text-muted">
            Already have an invite?{" "}
            <Link href={sitePaths.onboard} className="font-semibold text-primary hover:underline">
              Start onboarding
            </Link>
          </p>
        </div>
      </section>

      {/* Content-width form */}
      <section className="border-b border-line bg-canvas">
        <div className="mx-auto w-full max-w-xl px-4 py-10 sm:max-w-2xl sm:px-6 sm:py-14">
          <PartnershipRequestForm />
        </div>
      </section>

      <section className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <h2 className="text-center text-lg font-extrabold tracking-tight text-ink sm:text-xl">
          How onboarding works
        </h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-3 sm:gap-5">
          {[
            { step: "1", title: "Request", body: "Share club and campus details in the form." },
            { step: "2", title: "Review", body: "Partnerships confirms fit and emails your invite." },
            { step: "3", title: "Launch", body: "Create your Club OS workspace and invite your team." },
          ].map((item) => (
            <li key={item.step} className="text-center sm:text-left">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Step {item.step}</p>
              <p className="mt-2 text-base font-extrabold text-ink">{item.title}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <SiteFooter />
    </main>
  );
}
