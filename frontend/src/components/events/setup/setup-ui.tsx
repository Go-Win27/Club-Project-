import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function SetupChoiceCards({
  value,
  onChange,
  options,
  columns = 3,
}: {
  value?: string;
  onChange: (id: string) => void;
  options: { id: string; label: string; hint: string }[];
  columns?: 2 | 3 | 4;
}) {
  return (
    <div
      className={cn(
        "grid gap-2",
        columns === 2 && "sm:grid-cols-2",
        columns === 3 && "sm:grid-cols-3",
        columns === 4 && "sm:grid-cols-2 lg:grid-cols-4",
      )}
    >
      {options.map((option) => {
        const active = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            className={cn(
              "rounded-xl border p-3 text-left transition",
              active ? "border-primary bg-primary-soft" : "border-line bg-white hover:border-primary/30",
            )}
          >
            <p className={cn("text-[13px] font-bold", active ? "text-primary" : "text-ink")}>{option.label}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted">{option.hint}</p>
          </button>
        );
      })}
    </div>
  );
}

export function SetupEmpty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-canvas/50 px-3.5 py-5 text-center">
      <p className="text-[13px] font-semibold text-ink">{title}</p>
      <p className="mt-0.5 text-[12px] leading-snug text-muted">{body}</p>
    </div>
  );
}

export function SetupRemove({ onClick, label = "Remove" }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-7 shrink-0 items-center rounded-full px-2 text-[11px] font-bold text-danger hover:bg-danger/10"
    >
      {label}
    </button>
  );
}

export function SetupNotice({
  tone = "warning",
  children,
}: {
  tone?: "warning" | "muted";
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        "rounded-xl border px-3.5 py-2.5 text-[13px] font-medium",
        tone === "warning" && "border-warning/30 bg-warning/10 text-warning",
        tone === "muted" && "border-line bg-canvas text-muted",
      )}
    >
      {children}
    </p>
  );
}
