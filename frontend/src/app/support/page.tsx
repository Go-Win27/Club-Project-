import type { Metadata } from "next";
import Link from "next/link";
import { LegalSection, LegalShell } from "@/components/legal/LegalShell";
import { SupportRequestForm } from "@/components/support/SupportRequestForm";
import { legalEntity } from "@/lib/legal";
import { onboardPath, sitePaths } from "@/lib/site";

export const metadata: Metadata = {
  title: "Support",
  description: `Club and general support for SkillCrunch Campus (${legalEntity.domain}).`,
};

export default function SupportPage() {
  return (
    <LegalShell
      title="Support"
      description={`Get help with your club workspace or general questions about ${legalEntity.productName}.`}
    >
      <section id="club" className="scroll-mt-24 rounded-2xl border border-line bg-canvas p-5">
        <h2 className="text-lg font-extrabold text-ink">Club support</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          For invite codes, starting a club, members, events, registrations, reminders, and
          workspace access issues.
        </p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted">
          <li>
            Have an invite?{" "}
            <Link href={onboardPath()} className="font-semibold text-primary">
              Start your club
            </Link>
          </li>
          <li>
            Already have a club?{" "}
            <Link href={sitePaths.loginClub} className="font-semibold text-primary">
              Club OS sign in
            </Link>
          </li>
        </ul>
        <p className="mt-4 text-sm text-muted">
          Email{" "}
          <a href={`mailto:${legalEntity.contacts.clubs}`} className="font-semibold text-primary">
            {legalEntity.contacts.clubs}
          </a>
        </p>
      </section>

      <section id="general" className="scroll-mt-24 rounded-2xl border border-line bg-canvas p-5">
        <h2 className="text-lg font-extrabold text-ink">General support</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          For product questions, account recovery, security reports, and anything not specific to a
          single club workflow.
        </p>
        <p className="mt-4 text-sm text-muted">
          Email{" "}
          <a href={`mailto:${legalEntity.contacts.support}`} className="font-semibold text-primary">
            {legalEntity.contacts.support}
          </a>
        </p>
      </section>

      <SupportRequestForm />

      <LegalSection title="Related">
        <p>
          <Link href={sitePaths.partnership}>Partnership</Link> ·{" "}
          <Link href={sitePaths.legal}>Legal</Link> ·{" "}
          <Link href={sitePaths.grievance}>Grievance Redressal</Link>
        </p>
      </LegalSection>
    </LegalShell>
  );
}
