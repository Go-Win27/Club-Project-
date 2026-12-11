import type { Metadata } from "next";
import Link from "next/link";
import { LegalSection, LegalShell } from "@/components/legal/LegalShell";
import { legalEntity } from "@/lib/legal";
import { sitePaths } from "@/lib/site";

export const metadata: Metadata = {
  title: "Grievance Redressal",
  description: `Grievance Officer and complaint process for SkillCrunch Campus (${legalEntity.domain}).`,
};

export default function GrievancePage() {
  const officer = legalEntity.grievanceOfficer;
  const timelines = legalEntity.intermediaryTimelines;

  return (
    <LegalShell
      title="Grievance Redressal"
      description={`We maintain a published grievance mechanism consistent with the SPDI Rules, 2011 and Intermediary Guidelines expectations under Indian IT law.`}
    >
      <LegalSection title="1. Grievance Officer">
        <p>
          In line with Rule 5(9) of the SPDI Rules (grievances addressed in a time-bound manner,
          with a designated officer whose details are published), we designate:
        </p>
        <div className="rounded-xl border border-line bg-white p-4 text-ink">
          <p className="font-extrabold">{officer.name}</p>
          <p className="mt-1 text-sm text-muted">{officer.title}</p>
          <p className="mt-3 text-sm">
            Email:{" "}
            <a href={`mailto:${officer.email}`} className="font-semibold text-primary">
              {officer.email}
            </a>
          </p>
          <p className="mt-1 text-sm text-muted">
            Platform:{" "}
            <Link href={sitePaths.home} className="font-semibold text-primary">
              {legalEntity.domain}
            </Link>
          </p>
          <p className="mt-1 text-sm text-muted">Address for correspondence: {legalEntity.registeredAddress}</p>
        </div>
      </LegalSection>

      <LegalSection title="2. What you can complain about">
        <ul>
          <li>
            <strong>Privacy / personal data</strong> — under our Privacy Policy and applicable SPDI /
            DPDP principles;
          </li>
          <li>
            <strong>Content / conduct</strong> — material that may violate our Acceptable Use Policy
            or applicable Intermediary Guidelines categories;
          </li>
          <li>Account access, security, or suspected unauthorised use;</li>
          <li>Other Service-related grievances by users or affected persons.</li>
        </ul>
      </LegalSection>

      <LegalSection title="3. How to file">
        <p>Email the Grievance Officer with:</p>
        <ul>
          <li>Your name and contact email;</li>
          <li>Account email / club name (if applicable);</li>
          <li>Whether the complaint is about privacy, content, or another Service issue;</li>
          <li>Clear description of the issue and when it occurred;</li>
          <li>Relevant URLs, screenshots, or message IDs;</li>
          <li>The outcome you seek.</li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Response timelines">
        <p>We commit to the following published timelines:</p>
        <ul>
          <li>
            <strong>Acknowledgement</strong> — within{" "}
            <strong>{timelines.acknowledgementHours} hours</strong> of receipt of a complete
            complaint (Intermediary Guidelines-style acknowledgement for applicable content /
            platform grievances);
          </li>
          <li>
            <strong>Action / resolution (content &amp; platform grievances)</strong> — endeavour to
            resolve within <strong>{timelines.resolutionDays} days</strong> where those Guidelines
            apply;
          </li>
          <li>
            <strong>Privacy grievances (SPDI Rule 5(9))</strong> — redress{" "}
            <strong>{officer.responseWindow}</strong>.
          </li>
        </ul>
        <p>
          Complex cases involving third parties or law-enforcement coordination may require
          additional time; we will keep you informed where feasible.
        </p>
      </LegalSection>

      <LegalSection title="5. Escalation">
        <p>
          If you are unsatisfied with the resolution, write to{" "}
          <a href={`mailto:${legalEntity.contacts.legal}`}>{legalEntity.contacts.legal}</a> with
          subject “Escalation – Grievance”. Nothing in this process limits your rights under
          applicable Indian law, including remedies before competent authorities or courts.
        </p>
      </LegalSection>

      <LegalSection title="6. Related policies">
        <p>
          <Link href={sitePaths.privacy}>Privacy Policy</Link> ·{" "}
          <Link href={sitePaths.terms}>Terms of Service</Link> ·{" "}
          <Link href={sitePaths.acceptableUse}>Acceptable Use</Link> ·{" "}
          <Link href={sitePaths.cookies}>Cookie Policy</Link>
        </p>
      </LegalSection>
    </LegalShell>
  );
}
