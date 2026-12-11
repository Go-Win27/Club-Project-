import type { Metadata } from "next";
import Link from "next/link";
import { LegalSection, LegalShell } from "@/components/legal/LegalShell";
import { legalEntity } from "@/lib/legal";
import { sitePaths } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: `Terms governing use of SkillCrunch Campus at ${legalEntity.domain}.`,
};

export default function TermsPage() {
  return (
    <LegalShell
      title="Terms of Service"
      description={`These Terms of Service (“Terms”) govern access to and use of ${legalEntity.productName} at ${legalEntity.domain}. By using the Service, you agree to these Terms.`}
    >
      <LegalSection title="1. Agreement">
        <p>
          These Terms form a binding agreement between you and {legalEntity.brandName} regarding{" "}
          {legalEntity.productName} (the “Service”). If you use the Service on behalf of a club or
          institution, you represent that you have authority to bind that entity.
        </p>
        <p>
          Related policies form part of these Terms by reference:{" "}
          <Link href={sitePaths.privacy}>Privacy Policy</Link>,{" "}
          <Link href={sitePaths.cookies}>Cookie Policy</Link>,{" "}
          <Link href={sitePaths.acceptableUse}>Acceptable Use Policy</Link>, and{" "}
          <Link href={sitePaths.grievance}>Grievance Redressal</Link>. Consent version:{" "}
          {legalEntity.consentVersion}.
        </p>
      </LegalSection>

      <LegalSection title="2. The Service (free platform)">
        <p>
          Campus provides tools for college clubs to create workspaces, host events, collect
          registrations, send reminders, manage attendance/certificate metadata, and related
          community operations. <strong>The Campus platform is free for clubs and students</strong>{" "}
          under the current offering. Features may evolve; material paid conversions (if any) will
          be disclosed with reasonable notice.
        </p>
        <p>
          Clubs may display ticket labels, capacity tiers, or nominal ₹ amounts for planning. Unless
          we expressly enable payment processing, <strong>Campus does not collect event fees</strong>{" "}
          — any payment between attendees and clubs happens outside the platform and is solely
          between those parties. We are not a payment gateway, escrow, or marketplace for tickets.
        </p>
      </LegalSection>

      <LegalSection title="3. Eligibility and accounts">
        <ul>
          <li>You must provide accurate registration information;</li>
          <li>
            You confirm you are 18+ or using Campus with appropriate guardian / institutional
            permission where required;
          </li>
          <li>You are responsible for safeguarding credentials and invite links;</li>
          <li>Club owners/admins are responsible for members they invite and content they publish;</li>
          <li>We may suspend accounts that violate these Terms or applicable law.</li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Invite-only access">
        <p>
          Club onboarding may require a valid invite code or link. Invite distribution is controlled
          by us and/or authorised partners. Misuse of invites (resale, scraping, unauthorised mass
          onboarding) is prohibited.
        </p>
      </LegalSection>

      <LegalSection title="5. Your content and licence">
        <p>
          You retain ownership of content you upload (event copy, logos, photos, form responses you
          collect, etc.). You grant us a limited licence to host, process, transmit, and display
          that content solely to operate the Service for you and your club.
        </p>
        <p>
          You represent that you have rights to the content you submit and that it does not violate
          law, third-party rights, or our Acceptable Use Policy.
        </p>
      </LegalSection>

      <LegalSection title="6. Club responsibilities">
        <p>Club owners and admins agree that they are responsible for:</p>
        <ul>
          <li>Obtaining any institutional permissions required for events;</li>
          <li>Lawful collection of registrant data via forms they publish;</li>
          <li>Accuracy of certificates, attendance records, and communications they send;</li>
          <li>Honouring privacy commitments to their members and attendees;</li>
          <li>
            Any fees, refunds, or disputes related to events they organise (including off-platform
            payments).
          </li>
        </ul>
        <p>
          Certificates and public pages created by clubs are club-issued records facilitated by
          Campus — not academic degrees or government credentials issued by {legalEntity.brandName}.
        </p>
      </LegalSection>

      <LegalSection title="7. Intermediary role and due diligence">
        <p>
          To the extent Campus hosts user-generated content, we may operate as an “intermediary”
          under the IT Act, 2000 and the Intermediary Guidelines Rules, 2021. We:
        </p>
        <ul>
          <li>Publish rules (these Terms and the Acceptable Use Policy) and a grievance mechanism;</li>
          <li>Do not claim to proactively monitor all user content;</li>
          <li>
            May remove or disable access to material upon actual knowledge of unlawful content, or
            pursuant to a valid court / government order, consistent with law;
          </li>
          <li>
            Are not liable for club- or user-generated content except as required by applicable law
            after due diligence obligations are met.
          </li>
        </ul>
        <p>
          Timelines for acknowledgement and action on applicable grievances are published on our{" "}
          <Link href={sitePaths.grievance}>Grievance Redressal</Link> page.
        </p>
      </LegalSection>

      <LegalSection title="8. Prohibited conduct">
        <p>
          You must follow the <Link href={sitePaths.acceptableUse}>Acceptable Use Policy</Link>.
          Breaches may result in suspension or termination without refund (Service is free).
        </p>
      </LegalSection>

      <LegalSection title="9. Intellectual property">
        <p>
          The Service, branding, software, and documentation are owned by {legalEntity.brandName}{" "}
          or its licensors. You may not copy, reverse engineer, or misuse our marks except as
          allowed by law or written permission.
        </p>
      </LegalSection>

      <LegalSection title="10. Disclaimers">
        <p>
          THE SERVICE IS PROVIDED “AS IS” AND “AS AVAILABLE”. TO THE MAXIMUM EXTENT PERMITTED BY
          LAW, WE DISCLAIM WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND
          NON-INFRINGEMENT. We do not guarantee uninterrupted availability or that the Service will
          meet every institutional compliance need without your own processes. Clubs remain
          responsible for the accuracy of events, attendance, and certificates they configure.
        </p>
      </LegalSection>

      <LegalSection title="11. Limitation of liability">
        <p>
          To the maximum extent permitted by applicable law, {legalEntity.brandName} will not be
          liable for indirect, incidental, special, consequential, or punitive damages, or loss of
          data/profits arising from your use of the Service. Our aggregate liability for claims
          relating to the Service is limited to INR 1,000 (or the amount you paid us in the prior
          12 months, if any — currently none for free use).
        </p>
      </LegalSection>

      <LegalSection title="12. Indemnity">
        <p>
          You agree to indemnify and hold harmless {legalEntity.brandName} from claims arising out of
          your content, your events, your misuse of the Service, off-platform payments you arrange,
          or your violation of these Terms or law.
        </p>
      </LegalSection>

      <LegalSection title="13. Suspension and termination">
        <p>
          You may stop using the Service at any time. We may suspend or terminate access for
          violations, risk, or legal reasons. Provisions that by nature should survive
          (IP, disclaimers, liability limits, indemnity) will survive termination.
        </p>
      </LegalSection>

      <LegalSection title="14. Governing law and disputes">
        <p>
          These Terms are governed by the <strong>{legalEntity.governingLaw}</strong>. Courts in
          India shall have exclusive jurisdiction, subject to mandatory consumer protections that
          cannot be waived.
        </p>
      </LegalSection>

      <LegalSection title="15. Changes">
        <p>
          We may update these Terms. Continued use after the updated “Last updated” date constitutes
          acceptance of the revised Terms, except where additional consent is required by law.
        </p>
      </LegalSection>

      <LegalSection title="16. Contact">
        <p>
          Legal: <a href={`mailto:${legalEntity.contacts.legal}`}>{legalEntity.contacts.legal}</a>
          <br />
          Support: <a href={`mailto:${legalEntity.contacts.support}`}>{legalEntity.contacts.support}</a>
          <br />
          Grievance: <Link href={sitePaths.grievance}>Grievance Redressal</Link>
        </p>
      </LegalSection>
    </LegalShell>
  );
}
