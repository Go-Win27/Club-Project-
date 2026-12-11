"use client";

import Link from "next/link";
import { legalEntity } from "@/lib/legal";
import { sitePaths } from "@/lib/site";
import { cn } from "@/lib/cn";

type ConsentCheckboxProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  id?: string;
  className?: string;
  /** Shorter copy for dense forms (event registration). */
  compact?: boolean;
  error?: string | null;
};

export function ConsentCheckbox({
  checked,
  onChange,
  id = "legal-consent",
  className,
  compact = false,
  error,
}: ConsentCheckboxProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 rounded border-line text-primary focus:ring-primary"
          required
        />
        <span className={cn("leading-relaxed text-muted", compact ? "text-[11px] sm:text-xs" : "text-xs sm:text-[13px]")}>
          {compact ? (
            <>
              I agree to the{" "}
              <Link href={sitePaths.terms} className="font-semibold text-primary hover:underline" target="_blank">
                Terms
              </Link>
              {" "}and{" "}
              <Link href={sitePaths.privacy} className="font-semibold text-primary hover:underline" target="_blank">
                Privacy Policy
              </Link>
              . My details may be shared with the organising club to run this event.
            </>
          ) : (
            <>
              I am 18+ (or using Campus with appropriate guardian / institutional permission), and I
              agree to the{" "}
              <Link href={sitePaths.terms} className="font-semibold text-primary hover:underline" target="_blank">
                Terms of Service
              </Link>
              ,{" "}
              <Link href={sitePaths.privacy} className="font-semibold text-primary hover:underline" target="_blank">
                Privacy Policy
              </Link>
              , and{" "}
              <Link href={sitePaths.acceptableUse} className="font-semibold text-primary hover:underline" target="_blank">
                Acceptable Use Policy
              </Link>
              . Policy version {legalEntity.consentVersion}.
            </>
          )}
        </span>
      </label>
      {error ? <p className="pl-7 text-xs font-semibold text-danger">{error}</p> : null}
    </div>
  );
}
