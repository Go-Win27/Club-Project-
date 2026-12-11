import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell } from "@/components/legal/LegalShell";
import { legalEntity, legalNav } from "@/lib/legal";
import { sitePaths } from "@/lib/site";

export const metadata: Metadata = {
  title: "Legal",
  description: `Legal policies for SkillCrunch Campus on ${legalEntity.domain}.`,
};

export default function LegalIndexPage() {
  return (
    <LegalShell
      title="Legal"
      description={`Policies that govern ${legalEntity.productName}. Pick a document below — each page includes official Indian IT / data-law references.`}
    >
      <ul className="space-y-3">
        {legalNav.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="flex items-center justify-between rounded-xl border border-line bg-white px-4 py-3 text-sm font-semibold text-ink transition hover:border-primary/30 hover:bg-primary-soft/40"
            >
              {item.label}
              <span className="text-primary">→</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-6 rounded-xl border border-line bg-canvas p-4 text-[13px] leading-relaxed text-muted sm:text-sm">
        <p className="font-semibold text-ink">Compliance note</p>
        <p className="mt-1.5">
          Policies are drafted for Indian IT / data-protection expectations (IT Act, SPDI Rules,
          Intermediary Guidelines, and DPDP Act principles as notified). They are not a substitute
          for formal legal advice. Consent version: {legalEntity.consentVersion}.
        </p>
      </div>
      <p className="mt-6 text-sm text-muted">
        Need help choosing? Email{" "}
        <a href={`mailto:${legalEntity.contacts.legal}`} className="font-semibold text-primary">
          {legalEntity.contacts.legal}
        </a>{" "}
        or visit{" "}
        <Link href={sitePaths.grievance} className="font-semibold text-primary">
          Grievance Redressal
        </Link>
        .
      </p>
    </LegalShell>
  );
}
