"use client";

import { IconCheck, IconCopy, IconEmails, SocialMark } from "@/components/icons";
import { cn } from "@/lib/cn";

export type ConnectItem = {
  id: string;
  href: string;
  label: string;
  value: string;
  external?: boolean;
};

const TONES: Record<string, string> = {
  email: "bg-primary-soft text-primary",
  website: "bg-primary-soft text-primary",
  instagram: "bg-rose-50 text-[#E1306C]",
  twitter: "bg-zinc-100 text-ink",
  linkedin: "bg-sky-50 text-[#0A66C2]",
  youtube: "bg-red-50 text-[#E11D48]",
  discord: "bg-indigo-50 text-[#5865F2]",
  whatsapp: "bg-emerald-50 text-[#16A34A]",
  github: "bg-zinc-100 text-ink",
};

export function ConnectBar({
  items,
  emptyText,
  copied,
  onCopy,
}: {
  items: ConnectItem[];
  emptyText: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <section className="mt-3.5 overflow-hidden surface-panel sm:mt-4">
      <div className="flex items-center gap-2 px-2.5 py-2 sm:px-3.5">
        <p className="hidden shrink-0 px-1 text-[11px] font-bold uppercase tracking-[0.12em] text-muted sm:block">
          Connect
        </p>
        <div className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex w-max items-center gap-1">
            {items.length === 0 ? (
              <p className="px-1.5 py-1.5 text-[13px] text-muted">{emptyText}</p>
            ) : (
              items.map((item) => <ConnectChip key={item.id} item={item} />)
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center self-stretch border-l border-line/80 pl-1.5 sm:pl-2">
          <button
            type="button"
            onClick={onCopy}
            className="inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold text-ink transition-colors hover:bg-canvas hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary/40 sm:px-3"
            aria-label={copied ? "Link copied" : "Copy page link"}
          >
            {copied ? <IconCheck size={15} className="text-success" /> : <IconCopy size={15} />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
        </div>
      </div>
    </section>
  );
}

function ConnectChip({ item }: { item: ConnectItem }) {
  return (
    <a
      href={item.href}
      target={item.external ? "_blank" : undefined}
      rel={item.external ? "noreferrer" : undefined}
      title={item.label}
      aria-label={`${item.label}: ${item.value}`}
      className="inline-flex h-9 max-w-[15.5rem] items-center gap-2 rounded-full bg-canvas pl-1 pr-3 transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary/40"
    >
      <span
        className={cn(
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
          TONES[item.id] ?? "bg-primary-soft text-primary",
        )}
      >
        {item.id === "email" ? <IconEmails size={14} /> : <SocialMark id={item.id} size={14} />}
      </span>
      <span className="min-w-0 truncate text-[13px] font-semibold tracking-[-0.01em] text-ink">
        {item.value}
      </span>
    </a>
  );
}
