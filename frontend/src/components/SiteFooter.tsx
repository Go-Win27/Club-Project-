import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { legalEntity } from "@/lib/legal";
import { footerNav } from "@/lib/nav";
import { SITE_DOMAIN, sitePaths } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#0f1220] text-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
        <div className="grid gap-8 lg:grid-cols-[1.2fr_2fr] lg:gap-16">
          <div>
            <BrandMark light />
            <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-white/60 sm:mt-4 sm:text-sm">
              Free community OS for college clubs — events, registrations, reminders, and
              certificates.
            </p>
            <p className="mt-3 text-[13px] font-semibold text-white/80 sm:mt-4 sm:text-sm">
              {SITE_DOMAIN}
            </p>
            <Link href={sitePaths.partnership} className="btn-primary btn-primary-sm mt-4 sm:mt-5">
              Start your club
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 sm:gap-8">
            {footerNav.map((column) => (
              <div key={column.title} className={column.title === "Legal" ? "col-span-2 sm:col-span-1" : ""}>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/45 sm:text-[11px]">
                  {column.title}
                </p>
                <ul className="mt-3 space-y-2 sm:mt-4 sm:space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.href + link.label}>
                      <Link
                        href={link.href}
                        className="text-[13px] font-medium text-white/70 transition hover:text-white sm:text-sm"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2.5 border-t border-white/10 pt-5 sm:mt-12 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:pt-6">
          <p className="text-[11px] text-white/40 sm:text-xs">
            © {new Date().getFullYear()} {legalEntity.productName}. Free for clubs &amp; students.
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-white/45 sm:gap-x-4 sm:gap-y-2 sm:text-xs">
            <Link href={sitePaths.privacy} className="hover:text-white">
              Privacy
            </Link>
            <Link href={sitePaths.terms} className="hover:text-white">
              Terms
            </Link>
            <Link href={sitePaths.cookies} className="hover:text-white">
              Cookies
            </Link>
            <Link href={sitePaths.acceptableUse} className="hover:text-white">
              Acceptable use
            </Link>
            <Link href={sitePaths.grievance} className="hover:text-white">
              Grievance
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
