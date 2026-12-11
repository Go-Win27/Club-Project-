import Link from "next/link";
import { legalQuickLinks } from "@/lib/legal";
import { cn } from "@/lib/cn";

export function LegalLinksStrip({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <nav
      aria-label="Legal"
      className={cn(
        "flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] sm:text-xs",
        light ? "text-white/55" : "text-muted",
        className,
      )}
    >
      {legalQuickLinks.map((item, i) => (
        <span key={item.href} className="inline-flex items-center gap-2">
          {i > 0 ? <span aria-hidden className={light ? "text-white/25" : "text-line"}>·</span> : null}
          <Link
            href={item.href}
            className={cn(
              "font-semibold transition hover:underline",
              light ? "text-white/70 hover:text-white" : "text-ink/70 hover:text-primary",
            )}
          >
            {item.label}
          </Link>
        </span>
      ))}
    </nav>
  );
}
