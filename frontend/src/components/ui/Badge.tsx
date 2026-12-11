import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "primary" | "muted" | "success" | "warning" | "danger";

const tones: Record<Tone, string> = {
  primary: "bg-primary-soft text-primary",
  muted: "bg-canvas text-muted",
  success: "bg-emerald-500/12 text-emerald-700",
  warning: "bg-amber-500/15 text-amber-700",
  danger: "bg-red-50 text-danger",
};

export function Badge({
  tone = "primary",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-md px-2 text-[11px] font-semibold capitalize tracking-wide",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function statusTone(status?: string | null): Tone {
  const value = (status ?? "").toLowerCase();
  if (["active", "confirmed", "published", "approved", "sent", "completed"].includes(value)) return "success";
  if (["pending", "requested", "draft", "waitlisted"].includes(value)) return "warning";
  if (["rejected", "cancelled", "removed", "failed"].includes(value)) return "danger";
  return "muted";
}
