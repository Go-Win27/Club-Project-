import type { ReactNode } from "react";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { legalEntity, legalReferences } from "@/lib/legal";
import { sitePaths } from "@/lib/site";

export function LegalShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-white text-ink">
      <SiteHeader />

      <article className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-16">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary sm:text-xs">Legal</p>
        <h1 className="mt-2 text-[1.6rem] font-extrabold tracking-tight text-ink sm:mt-3 sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-muted sm:mt-3 sm:text-base">{description}</p>
        <p className="mt-3 text-[11px] font-medium text-muted sm:mt-4 sm:text-xs">
          Effective: {legalEntity.effectiveDate} · Last updated: {legalEntity.lastUpdated} ·{" "}
          <Link href={sitePaths.home} className="text-primary hover:underline">
            {legalEntity.domain}
          </Link>
        </p>

        <div className="prose-legal mt-7 space-y-6 text-[13px] leading-relaxed text-ink/90 sm:mt-10 sm:space-y-8 sm:text-[15px]">
          {children}
        </div>

        <section className="mt-8 rounded-xl border border-line bg-canvas p-4 sm:mt-12 sm:rounded-2xl sm:p-5">
          <h2 className="text-[15px] font-extrabold text-ink sm:text-base">Official references</h2>
          <p className="mt-2 text-[13px] text-muted sm:text-sm">
            These pages are drafted for transparency and compliance with Indian IT / data rules
            applicable to online platforms. They are not a substitute for formal legal advice. For
            disputes or complaints, see{" "}
            <Link href={sitePaths.grievance} className="font-semibold text-primary hover:underline">
              Grievance Redressal
            </Link>
            .
          </p>
          <ul className="mt-3 space-y-2.5 sm:mt-4 sm:space-y-3">
            {legalReferences.map((ref) => (
              <li key={ref.href} className="text-[13px] sm:text-sm">
                <a
                  href={ref.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary hover:underline"
                >
                  {ref.title}
                </a>
                <p className="mt-0.5 text-[12px] text-muted sm:text-[13px]">{ref.note}</p>
              </li>
            ))}
          </ul>
        </section>
      </article>

      <SiteFooter />
    </main>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-[15px] font-extrabold tracking-tight text-ink sm:text-lg">{title}</h2>
      <div className="mt-2.5 space-y-2.5 text-[13px] text-muted sm:mt-3 sm:space-y-3 sm:text-[15px] [&_a]:font-semibold [&_a]:text-primary [&_strong]:font-semibold [&_strong]:text-ink [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}
