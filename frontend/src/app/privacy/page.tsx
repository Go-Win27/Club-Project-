import type { Metadata } from "next";
import Link from "next/link";
import { LegalSection, LegalShell } from "@/components/legal/LegalShell";
import { legalEntity, retentionGuidance, subProcessors } from "@/lib/legal";
import { sitePaths } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How SkillCrunch Campus collects, uses, and protects personal data on ${legalEntity.domain}.`,
};

export default function PrivacyPage() {
  return (
    <LegalShell
      title="Privacy Policy"
      description={`This Privacy Policy explains how ${legalEntity.productName} (“we”, “us”) collects, uses, stores, shares, and protects personal information when you use ${legalEntity.domain} and related services.`}
    >
      <LegalSection title="1. Data Fiduciary / who we are">
        <p>
          <strong>{legalEntity.productName}</strong> is operated by {legalEntity.brandName} and is
          available at <Link href={sitePaths.home}>{legalEntity.domain}</Link>. For purposes of the
          Digital Personal Data Protection Act, 2023 (“DPDP Act”) as applicable, and the SPDI Rules,
          2011, we act as the organisation determining purposes and means of processing for platform
          account, security, and infrastructure data (often called a <strong>Data Fiduciary</strong>{" "}
          under DPDP).
        </p>
        <p>
          Correspondence address: {legalEntity.registeredAddress}. Privacy contact:{" "}
          <a href={`mailto:${legalEntity.contacts.privacy}`}>{legalEntity.contacts.privacy}</a>.
        </p>
        <p>
          <strong>Clubs and organisers</strong> decide what event forms to publish and how to use
          registrant data for their events. In those cases, the organising club is responsible for
          lawful collection and use of that event data; Campus provides the tools and processes data
          to operate the Service for the club and attendees.
        </p>
      </LegalSection>

      <LegalSection title="2. Scope and legal basis">
        <p>
          This Policy is published for transparency and compliance under Indian law, including:
        </p>
        <ul>
          <li>
            the <strong>Information Technology Act, 2000</strong> (as amended);
          </li>
          <li>
            the <strong>IT (Reasonable Security Practices and Procedures and Sensitive Personal
            Data or Information) Rules, 2011</strong> (“SPDI Rules”);
          </li>
          <li>
            applicable due-diligence expectations under the{" "}
            <strong>IT (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021</strong>;
            and
          </li>
          <li>
            principles under the <strong>DPDP Act, 2023</strong> as its provisions and Rules are
            notified and brought into force.
          </li>
        </ul>
        <p>
          By creating an account, registering for an event, providing information, or using the
          Service, you acknowledge this Policy. Where consent is required, we request it through
          clear checkboxes or notices (policy version {legalEntity.consentVersion}).
        </p>
      </LegalSection>

      <LegalSection title="3. Information we collect">
        <p>Depending on how you use Campus, we may collect:</p>
        <ul>
          <li>
            <strong>Account &amp; profile data</strong> — name, email, phone (optional), password
            (stored hashed), college/club affiliation, role within a club, avatar.
          </li>
          <li>
            <strong>Club &amp; event data</strong> — club name, descriptions, event details,
            registration responses, attendance records, certificate metadata, uploaded media.
          </li>
          <li>
            <strong>Communications data</strong> — transactional emails (invites, confirmations,
            reminders) and support / grievance correspondence.
          </li>
          <li>
            <strong>Technical data</strong> — IP address, device/browser type, approximate location
            derived from IP, logs, cookies and similar technologies (see our{" "}
            <Link href={sitePaths.cookies}>Cookie Policy</Link>).
          </li>
        </ul>
        <p>
          <strong>Sensitive personal data</strong> under the SPDI Rules (e.g. passwords) is collected
          only when necessary. We do not require payment card data for the free Campus offering.
        </p>
      </LegalSection>

      <LegalSection title="4. How we use information">
        <ul>
          <li>Provide, operate, secure, and improve the Campus platform;</li>
          <li>Create and manage club workspaces, events, and member access;</li>
          <li>Send transactional emails you or your club initiate;</li>
          <li>Issue and verify attendance / certificate records as configured by clubs;</li>
          <li>Respond to support and grievance requests;</li>
          <li>Detect abuse, fraud, and security incidents;</li>
          <li>Comply with law, court orders, or lawful government requests;</li>
          <li>Produce anonymised / aggregated insights that do not identify individuals.</li>
        </ul>
        <p>We do not sell personal data.</p>
      </LegalSection>

      <LegalSection title="5. Sharing and disclosure">
        <p>We may share information with:</p>
        <ul>
          <li>
            <strong>Club administrators / members</strong> — as needed for club operations and
            events you join or register for;
          </li>
          <li>
            <strong>Service providers / sub-processors</strong> — hosting, databases, email delivery,
            and infrastructure under confidentiality and security obligations (see §6);
          </li>
          <li>
            <strong>Legal / safety</strong> — when required by applicable law or to protect rights,
            safety, and integrity of users and the Service.
          </li>
        </ul>
        <p>
          Disclosure of sensitive personal data follows SPDI Rule 6 — prior permission where
          required, or as necessary for a legal obligation / lawful contract.
        </p>
      </LegalSection>

      <LegalSection title="6. Sub-processors">
        <p>
          We use trusted processors to operate Campus. Categories currently include:
        </p>
        <ul>
          {subProcessors.map((p) => (
            <li key={p.name}>
              <strong>{p.name}</strong> — {p.purpose}. Location: {p.location}.
            </li>
          ))}
        </ul>
        <p>
          We update this list when material processors change. Questions:{" "}
          <a href={`mailto:${legalEntity.contacts.privacy}`}>{legalEntity.contacts.privacy}</a>.
        </p>
      </LegalSection>

      <LegalSection title="7. Retention">
        <p>
          We retain personal data only as long as needed for the purposes above, legal duties, and
          security. Typical guidance:
        </p>
        <ul>
          {retentionGuidance.map((row) => (
            <li key={row.category}>
              <strong>{row.category}</strong> — {row.period}
            </li>
          ))}
        </ul>
      </LegalSection>

      <LegalSection title="8. Security">
        <p>
          We implement reasonable security practices and procedures appropriate to the nature of
          the data, aligned with SPDI Rule 8 (access controls, encryption in transit where
          supported, hashed passwords, and monitoring). No method of transmission or storage is
          100% secure; use strong unique passwords and protect invite links.
        </p>
      </LegalSection>

      <LegalSection title="9. Your choices and DPDP rights">
        <ul>
          <li>Access and update profile information in your account;</li>
          <li>Withdraw consent where processing is consent-based (may limit features);</li>
          <li>Request correction of inaccurate personal data;</li>
          <li>Request deletion / erasure of your account, subject to legal exceptions and club records that must be retained;</li>
          <li>
            Raise a grievance with our Grievance Officer (see{" "}
            <Link href={sitePaths.grievance}>Grievance Redressal</Link>).
          </li>
        </ul>
        <p>
          <strong>How to exercise rights:</strong> email{" "}
          <a href={`mailto:${legalEntity.contacts.privacy}`}>{legalEntity.contacts.privacy}</a> from
          your registered address with the subject “Data rights request”, stating whether you seek
          access, correction, or erasure. We aim to acknowledge within{" "}
          {legalEntity.intermediaryTimelines.acknowledgementHours} hours and respond within{" "}
          {legalEntity.grievanceOfficer.responseWindow}, subject to identity verification and legal
          holds. Under the DPDP Act framework (as applicable when in force), you may also have
          rights as a Data Principal to correction, erasure, and grievance redressal.
        </p>
      </LegalSection>

      <LegalSection title="10. Children and students">
        <p>
          Campus is intended for college clubs and students. If you are below the age of majority in
          your jurisdiction, use the Service only with appropriate guardian / institutional
          permission where required. Club admins must ensure registration forms they create do not
          unlawfully collect children’s data and must obtain any additional consents their college
          requires.
        </p>
      </LegalSection>

      <LegalSection title="11. Certificates and public pages">
        <p>
          Clubs may issue certificates and publish public club/event pages. Verification of a
          certificate confirms that Campus holds an issuance record configured by the organising
          club — it is <strong>not</strong> an academic degree, government credential, or
          institutional accreditation by {legalEntity.brandName}.
        </p>
      </LegalSection>

      <LegalSection title="12. Cross-border / international access">
        <p>
          Our primary audience and governing framework is India. If you access Campus from outside
          India, or if processors operate infrastructure in other regions to deliver the Service,
          information may be processed outside your location subject to this Policy and applicable
          contracts.
        </p>
      </LegalSection>

      <LegalSection title="13. Changes">
        <p>
          We may update this Policy to reflect product, legal, or operational changes. The “Last
          updated” date and consent version will change; material updates may be notified via the
          Service or email where appropriate.
        </p>
      </LegalSection>

      <LegalSection title="14. Contact">
        <p>
          Privacy: <a href={`mailto:${legalEntity.contacts.privacy}`}>{legalEntity.contacts.privacy}</a>
          <br />
          Legal: <a href={`mailto:${legalEntity.contacts.legal}`}>{legalEntity.contacts.legal}</a>
          <br />
          Grievance: see <Link href={sitePaths.grievance}>Grievance Redressal</Link>
        </p>
      </LegalSection>
    </LegalShell>
  );
}
