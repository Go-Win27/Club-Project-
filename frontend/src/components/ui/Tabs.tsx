"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Tabs({
  items,
  value,
  onChange,
  className,
  variant = "contained",
  equal = false,
}: {
  items: { id: string; label: string; shortLabel?: string; count?: number }[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
  variant?: "contained" | "bare" | "underline";
  equal?: boolean;
}) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (equal) return;
    const active = listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    active?.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
  }, [equal, value]);

  if (variant === "underline") {
    return (
      <div
        ref={listRef}
        role="tablist"
        className={cn(
          "min-w-0 border-b border-line",
          equal ? "grid w-full bg-canvas/40" : "event-tab-scroller",
          className,
        )}
        style={equal ? { gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` } : undefined}
      >
        {items.map((item) => {
          const active = item.id === value;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={item.label}
              onClick={() => onChange(item.id)}
              className={cn(
                "relative flex cursor-pointer items-center gap-1 text-[12px] font-semibold transition-colors sm:gap-1.5 sm:text-[13px]",
                equal ? "h-12 min-w-0 justify-center px-1.5 sm:px-3" : "h-9 shrink-0 px-3",
                active ? "font-bold text-ink" : "text-muted hover:bg-canvas/80 hover:text-ink",
              )}
            >
              <span className="truncate">
                {item.shortLabel ? (
                  <>
                    <span className="sm:hidden">{item.shortLabel}</span>
                    <span className="hidden sm:inline">{item.label}</span>
                  </>
                ) : (
                  item.label
                )}
              </span>
              {typeof item.count === "number" ? (
                <span
                  className={cn(
                    "inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full px-1.5 text-[10px] font-bold tabular-nums",
                    active ? "bg-primary-soft text-primary" : "bg-canvas text-muted",
                  )}
                >
                  {item.count}
                </span>
              ) : null}
              <span
                className={cn(
                  "absolute inset-x-2 -bottom-px h-[2px] rounded-full transition sm:inset-x-4",
                  active ? "bg-primary" : "bg-transparent",
                )}
              />
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      ref={listRef}
      role="tablist"
      className={cn(
        "event-tab-scroller min-w-0 items-center",
        variant === "contained" && "rounded-full border border-line bg-canvas p-0.5",
        variant === "bare" && "gap-1",
        className,
      )}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              "inline-flex h-7 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-full px-3.5 text-[12px] font-semibold tracking-[-0.01em] transition",
              active
                ? variant === "bare"
                  ? "bg-primary px-4 text-white shadow-[0_1px_2px_rgba(42,55,138,0.22)]"
                  : "bg-white text-ink shadow-[var(--shadow-sm)]"
                : "text-muted hover:bg-canvas hover:text-ink",
            )}
          >
            {item.label}
            {typeof item.count === "number" ? (
              <span
                className={cn(
                  "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1.5 text-[10px] font-bold tabular-nums",
                  active
                    ? variant === "bare"
                      ? "bg-white/20 text-white"
                      : "bg-canvas text-muted"
                    : "bg-canvas text-muted",
                )}
              >
                {item.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function SegmentedControl({
  items,
  value,
  onChange,
}: {
  items: { id: string; label: ReactNode }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-0.5 rounded-full border border-line bg-canvas p-0.5">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onChange(item.id)}
          className={cn(
            "flex h-8 items-center justify-center rounded-full px-3 text-[13px] font-semibold transition",
            value === item.id ? "bg-white text-primary shadow-[var(--shadow-sm)]" : "text-muted hover:text-ink",
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
