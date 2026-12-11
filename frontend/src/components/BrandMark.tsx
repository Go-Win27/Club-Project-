import Link from "next/link";
import { sitePaths } from "@/lib/site";

export function BrandMark({ light = false }: { light?: boolean }) {
  return (
    <Link href={sitePaths.home} className="inline-flex shrink-0 items-center gap-2 sm:gap-2.5">
      <span
        className={`inline-flex h-8 w-8 items-center justify-center rounded-xl text-xs font-extrabold shadow-sm sm:h-9 sm:w-9 sm:text-sm ${
          light ? "bg-white text-primary" : "bg-primary text-white"
        }`}
      >
        SC
      </span>
      <span
        className={`inline-flex items-baseline gap-1 text-[0.95rem] font-extrabold tracking-tight sm:text-[1.05rem] ${
          light ? "text-white" : "text-ink"
        }`}
      >
        <span>SkillCrunch</span>
        <span className={light ? "text-white/80" : "text-primary"}>Campus</span>
      </span>
    </Link>
  );
}
