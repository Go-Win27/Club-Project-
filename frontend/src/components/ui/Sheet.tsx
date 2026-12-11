"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";
import { IconClose } from "@/components/icons";
import { useLockBodyScroll } from "@/lib/use-lock-body-scroll";
import { useIsClient } from "@/lib/use-is-client";

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  toolbar,
  footer,
  wide = false,
  tall = false,
  xl = false,
  busy = false,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  toolbar?: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  tall?: boolean;
  xl?: boolean;
  /** When true, Escape / backdrop / X cannot dismiss the sheet (e.g. mid-save). */
  busy?: boolean;
  className?: string;
}) {
  const isClient = useIsClient();
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose, busy]);

  useEffect(() => {
    if (!open || !root) return;

    const onWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null;
      // Never trap wheel inside native scroll fields — otherwise reply textareas can't scroll.
      if (
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLInputElement ||
        target?.closest("textarea, [data-allow-wheel-scroll]")
      ) {
        return;
      }

      const body = target?.closest(".dialog-body");
      if (!(body instanceof HTMLElement) || !root.contains(body)) {
        e.preventDefault();
        return;
      }
      const atTop = body.scrollTop <= 0 && e.deltaY < 0;
      const atBottom = body.scrollTop + body.clientHeight >= body.scrollHeight - 1 && e.deltaY > 0;
      if (atTop || atBottom) e.preventDefault();
    };

    root.addEventListener("wheel", onWheel, { passive: false });
    return () => root.removeEventListener("wheel", onWheel);
  }, [open, root]);

  if (!isClient || !open) return null;

  return createPortal(
    <div ref={setRoot} className="dialog-root" role="presentation">
      <button
        type="button"
        aria-label="Close"
        className="dialog-backdrop"
        disabled={busy}
        onClick={() => {
          if (!busy) onClose();
        }}
      />
      <div
        className={cn("dialog-panel", wide && "is-wide", tall && "is-tall", xl && "is-xl", className)}
        role="dialog"
        aria-modal="true"
        aria-busy={busy || undefined}
        aria-label={title}
      >
        <div className="mx-auto mt-1.5 h-1 w-9 shrink-0 rounded-full bg-line sm:hidden" />

        <header className="flex shrink-0 items-start justify-between gap-3 px-4 pb-3 pt-2.5 sm:px-6 sm:pb-3.5 sm:pt-5">
          <div className="min-w-0">
            <h2 className="text-base font-extrabold tracking-tight text-ink sm:text-[1.125rem]">{title}</h2>
            {subtitle ? <p className="mt-1 text-[13px] leading-snug text-muted sm:text-sm">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-ink disabled:pointer-events-none disabled:opacity-40"
            aria-label="Close"
          >
            <IconClose size={16} />
          </button>
        </header>

        {toolbar ? <div className="shrink-0 space-y-2 border-b border-line px-4 pb-2.5 sm:px-6">{toolbar}</div> : null}

        <div className="dialog-body">{children}</div>

        {footer ? (
          <footer className="shrink-0 border-t border-line px-4 py-3.5 sm:px-6 sm:py-4">{footer}</footer>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

export function Toast({
  message,
  tone = "success",
  autoHideMs,
}: {
  message: string | null;
  tone?: "success" | "danger" | "warning" | "muted";
  /** Pass `false` to keep the toast until the parent clears it (sheet validation). */
  autoHideMs?: number | false;
}) {
  const [visible, setVisible] = useState(Boolean(message));
  const tokenRef = useRef(0);

  const hideAfter =
    autoHideMs === false
      ? null
      : autoHideMs ?? (tone === "danger" || tone === "warning" ? 5200 : 2800);

  useEffect(() => {
    if (!message) {
      setVisible(false);
      return;
    }

    setVisible(true);
    if (hideAfter == null) return;

    const token = ++tokenRef.current;
    const timer = window.setTimeout(() => {
      if (tokenRef.current === token) setVisible(false);
    }, hideAfter);
    return () => window.clearTimeout(timer);
  }, [message, hideAfter]);

  if (!message || !visible) return null;

  const colors = {
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    danger: "border-red-200 bg-red-50 text-danger",
    warning: "border-amber-200 bg-amber-50 text-amber-800",
    muted: "border-line bg-canvas text-ink",
  };

  return (
    <p
      role="status"
      aria-live="polite"
      className={cn("animate-rise rounded-xl border px-3.5 py-2 text-[13px] font-semibold", colors[tone])}
    >
      {message}
    </p>
  );
}
