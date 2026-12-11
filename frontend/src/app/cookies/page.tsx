import type { Metadata } from "next";
import Link from "next/link";
import { LegalSection, LegalShell } from "@/components/legal/LegalShell";
import { cookieInventory, legalEntity } from "@/lib/legal";
import { sitePaths } from "@/lib/site";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description: `How SkillCrunch Campus uses cookies and similar technologies on ${legalEntity.domain}.`,
};

export default function CookiesPage() {
  return (
    <LegalShell
      title="Cookie Policy"
      description={`This Cookie Policy explains how ${legalEntity.productName} uses cookies and similar technologies on ${legalEntity.domain}. Read it with our Privacy Policy.`}
    >
      <LegalSection title="1. What are cookies?">
        <p>
          Cookies are small text files stored on your device when you visit a website. Similar
          technologies include local storage, session storage, and service-worker caches. They help
          websites keep you signed in, remember preferences, and run securely.
        </p>
      </LegalSection>

      <LegalSection title="2. How we use cookies / storage">
        <ul>
          <li>
            <strong>Essential / security</strong> — authenticate sessions, protect forms, and keep
            the Service working;
          </li>
          <li>
            <strong>Functional</strong> — remember UI choices such as club context or notice
            dismissal;
          </li>
          <li>
            <strong>Analytics (only if enabled later)</strong> — understand aggregate traffic. We do
            not sell analytics data. Optional analytics would be disclosed and gated where required.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Inventory (first-party)">
        <ul>
          {cookieInventory.map((row) => (
            <li key={row.name}>
              <strong>{row.name}</strong> ({row.type}) — {row.purpose}
            </li>
          ))}
        </ul>
        <p>
          We may update this inventory when the product changes. Essential storage is required to
          provide the Service you request (for example, remaining signed in).
        </p>
      </LegalSection>

      <LegalSection title="4. Legal context">
        <p>
          Practices here are described for transparency under the IT Act / SPDI Rules framework and
          notice principles aligned with the DPDP Act. Essential cookies and storage are used as
          needed to provide Campus.
        </p>
      </LegalSection>

      <LegalSection title="5. Managing cookies">
        <p>
          You can control cookies through your browser settings (block, delete, or alert). Blocking
          essential storage may prevent login or core features. You can re-read this Policy anytime
          at <Link href={sitePaths.cookies}>{legalEntity.domain}/cookies</Link>.
        </p>
      </LegalSection>

      <LegalSection title="6. Third parties">
        <p>
          Hosting, email, or infrastructure processors may set their own cookies subject to their
          policies and our contracts. See sub-processors in our{" "}
          <Link href={sitePaths.privacy}>Privacy Policy</Link>.
        </p>
      </LegalSection>

      <LegalSection title="7. Updates and contact">
        <p>
          We may update this Policy as our stack changes. Questions:{" "}
          <a href={`mailto:${legalEntity.contacts.privacy}`}>{legalEntity.contacts.privacy}</a>.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
