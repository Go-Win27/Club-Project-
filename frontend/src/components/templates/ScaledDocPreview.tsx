"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Renders the full document at its natural page size, then scales it to fit
 * the container so the live preview matches the real email/PDF output.
 */
export function ScaledDocPreview({
  children,
  naturalWidth,
  naturalHeight,
  maxHeight,
  className,
  frameClassName,
}: {
  children: ReactNode;
  /** Design width of the real document (px). */
  naturalWidth: number;
  /** Fixed page height (e.g. A4). When set, the canvas is a fixed page. */
  naturalHeight?: number;
  /** Optional clip height for card thumbnails. */
  maxHeight?: number | string;
  className?: string;
  frameClassName?: string;
}) {
  const shellRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [contentHeight, setContentHeight] = useState(naturalHeight ?? 0);

  useLayoutEffect(() => {
    const shell = shellRef.current;
    const content = contentRef.current;
    if (!shell || !content) return;

    const measure = () => {
      const available = Math.max(shell.clientWidth, 1);
      const next = Math.min(1, available / naturalWidth);
      setScale(next);
      setContentHeight(naturalHeight ?? (content.offsetHeight || content.scrollHeight));
    };

    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(shell);
    if (!naturalHeight) ro.observe(content);
    const t = window.setTimeout(measure, 120);
    return () => {
      ro.disconnect();
      window.clearTimeout(t);
    };
  }, [naturalWidth, naturalHeight]);

  const scaledHeight = Math.ceil(contentHeight * scale) || undefined;

  return (
    <div
      ref={shellRef}
      className={cn("tpl-preview-shell", className)}
      style={maxHeight != null ? { maxHeight, overflow: "hidden" } : undefined}
    >
      <div className="tpl-preview-viewport" style={{ height: scaledHeight }}>
        <div
          ref={contentRef}
          className={cn("tpl-preview-canvas", frameClassName)}
          style={{
            width: naturalWidth,
            height: naturalHeight,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/** Page sizes at 96dpi — match DomPDF A4 output. */
export const PREVIEW_PAGES = {
  email: { width: 520, height: undefined as number | undefined },
  /** A4 portrait: 210mm × 297mm */
  letter: { width: 794, height: 1123 },
  /** A4 landscape: 297mm × 210mm */
  certificate: { width: 1123, height: 794 },
} as const;

/** @deprecated Prefer PREVIEW_PAGES */
export const PREVIEW_WIDTHS = {
  email: PREVIEW_PAGES.email.width,
  letter: PREVIEW_PAGES.letter.width,
  certificate: PREVIEW_PAGES.certificate.width,
} as const;
