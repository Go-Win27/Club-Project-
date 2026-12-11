"use client";

import { useState } from "react";
import { copyText } from "@/lib/format";
import { toAppPath, toAppUrl } from "@/lib/site";
import { IconCheck, IconCopy, IconExternal } from "@/components/icons";
import { cn } from "@/lib/cn";

type Props = {
  url: string;
  onCopied?: () => void;
  compact?: boolean;
  className?: string;
};

export function EventPublicLinkActions({ url, onCopied, compact = false, className }: Props) {
  const [copied, setCopied] = useState(false);
  const path = toAppPath(url);
  const shareUrl = toAppUrl(url);

  async function handleCopy() {
    await copyText(shareUrl);
    setCopied(true);
    onCopied?.();
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <a
        href={path}
        target="_blank"
        rel="noreferrer"
        className={cn(
          "group inline-flex h-8 items-center gap-1.5 rounded-full bg-primary text-[12px] font-semibold tracking-[-0.01em] text-white shadow-[0_1px_2px_rgba(42,55,138,0.22)] transition-[background,transform,box-shadow] duration-150 hover:bg-primary-hover hover:shadow-[0_6px_16px_rgba(61,79,178,0.26)] active:translate-y-px active:bg-primary-deep",
          compact ? "min-w-[5.75rem] px-5" : "min-w-[7.5rem] px-6",
        )}
      >
        <IconExternal size={13} className="opacity-90 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        {compact ? "Open" : "Open event"}
      </a>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "Link copied" : "Copy event link"}
        className={cn(
          "inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full border text-[12px] font-semibold tracking-[-0.01em] transition-[background,border-color,color,transform,box-shadow] duration-150 active:translate-y-px",
          compact ? "min-w-[5.75rem] px-5" : "min-w-[7.5rem] px-6",
          copied
            ? "border-emerald-200 bg-emerald-50 text-emerald-700 shadow-none"
            : "border-line bg-white text-ink shadow-[var(--shadow-sm)] hover:border-primary/20 hover:bg-primary-soft hover:text-primary",
        )}
      >
        {copied ? <IconCheck size={13} /> : <IconCopy size={13} />}
        {copied ? "Copied" : compact ? "Copy" : "Copy link"}
      </button>
    </div>
  );
}
