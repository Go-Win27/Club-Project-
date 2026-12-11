import type { Metadata } from "next";
import Link from "next/link";
import { LegalSection, LegalShell } from "@/components/legal/LegalShell";
import { legalEntity } from "@/lib/legal";
import { sitePaths } from "@/lib/site";

export const metadata: Metadata = {
  title: "Acceptable Use Policy",
  description: `Rules for acceptable use of SkillCrunch Campus at ${legalEntity.domain}.`,
};

export default function AcceptableUsePage() {
  return (
    <LegalShell
      title="Acceptable Use Policy"
      description={`This Acceptable Use Policy (“AUP”) sets rules for using ${legalEntity.productName}. It forms part of the Terms of Service and supports compliance with Indian IT law.`}
    >
      <LegalSection title="1. Purpose">
        <p>
          Campus must remain a safe, lawful space for college clubs. This AUP prohibits misuse that
          harms users, institutions, or the platform, consistent with the IT Act, 2000 and
          Intermediary Guidelines Rules, 2021 due-diligence expectations.
        </p>
      </LegalSection>

      <LegalSection title="2. Prohibited content and activity">
        <p>You may not use Campus to upload, share, or facilitate:</p>
        <ul>
          <li>Illegal content, including content that violates Indian criminal or cyber laws;</li>
          <li>Child sexual abuse material or exploitation of minors;</li>
          <li>Hate speech, harassment, threats, or doxxing;</li>
          <li>Fraud, phishing, impersonation, or social-engineering attacks;</li>
          <li>Malware, spyware, or attempts to breach security / accounts;</li>
          <li>Spam, unsolicited bulk messages unrelated to legitimate club operations;</li>
          <li>Infringement of intellectual property or privacy rights of others;</li>
          <li>Obscene content in violation of applicable law;</li>
          <li>Misrepresentation of certificates, attendance, or institutional affiliation;</li>
          <li>Scraping, automated abuse, or circumvention of invite controls.</li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Club communications">
        <p>
          Email reminders and registration messages must relate to genuine club events and must not
          deceive recipients. Club admins must honour unsubscribe / opt-out requests for optional
          marketing-style messages they control.
        </p>
      </LegalSection>

      <LegalSection title="4. Enforcement">
        <p>
          We may investigate reports, remove content, suspend accounts, preserve logs for legal
          compliance, and cooperate with lawful requests from competent authorities. Repeated or
          severe violations may lead to permanent bans.
        </p>
      </LegalSection>

      <LegalSection title="5. Reporting">
        <p>
          Report violations to{" "}
          <a href={`mailto:${legalEntity.contacts.grievance}`}>{legalEntity.contacts.grievance}</a>{" "}
          or use our <Link href={sitePaths.grievance}>Grievance Redressal</Link> process. Include
          URLs, screenshots, and enough detail for us to locate the material. We acknowledge
          applicable complaints within {legalEntity.intermediaryTimelines.acknowledgementHours}{" "}
          hours and endeavour to act within {legalEntity.intermediaryTimelines.resolutionDays} days
          where Intermediary Guidelines timelines apply.
        </p>
      </LegalSection>

      <LegalSection title="6. Relationship to Terms">
        <p>
          Breaches of this AUP are breaches of the{" "}
          <Link href={sitePaths.terms}>Terms of Service</Link>. If there is a conflict, the Terms
          control unless a more specific AUP rule applies to prohibited conduct.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
