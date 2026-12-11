"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";

function renderPlainBlocks(text: string) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: { type: "text" | "quote"; lines: string[] }[] = [];

  for (const line of lines) {
    const isQuote = /^>\s?/.test(line);
    const cleaned = isQuote ? line.replace(/^>\s?/, "") : line;
    const last = blocks[blocks.length - 1];
    if (last && last.type === (isQuote ? "quote" : "text")) {
      last.lines.push(cleaned);
    } else {
      blocks.push({ type: isQuote ? "quote" : "text", lines: [cleaned] });
    }
  }

  return blocks;
}

/** Match Super Admin chrome — not OS — so emails don't go dark inside a light app. */
function useUiColorScheme(): "light" | "dark" {
  const [scheme, setScheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const read = () => {
      const root = document.documentElement;
      if (root.classList.contains("dark") || root.dataset.theme === "dark") {
        setScheme("dark");
        return;
      }
      if (root.classList.contains("light") || root.dataset.theme === "light") {
        setScheme("light");
        return;
      }

      // Infer from platform tokens (Campus is light-first).
      const surface = getComputedStyle(root).getPropertyValue("--surface").trim() || "#ffffff";
      setScheme(cssColorLooksDark(surface) ? "dark" : "light");
    };

    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme", "style"],
    });
    return () => mo.disconnect();
  }, []);

  return scheme;
}

function cssColorLooksDark(value: string): boolean {
  const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 < 128;
  }
  const rgb = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (rgb) {
    const r = Number(rgb[1]);
    const g = Number(rgb[2]);
    const b = Number(rgb[3]);
    return (r * 299 + g * 587 + b * 114) / 1000 < 128;
  }
  return false;
}

const LIGHT_THEME_LOCK = `
:root{color-scheme:light!important;}
html{background:#f7f8fc!important;}
body{background:transparent!important;color:#1a1d2e!important;}
.email-bg{background-color:#f7f8fc!important;}
.email-card{background-color:#ffffff!important;border-color:#e6e8f2!important;}
.email-ink,.email-heading{color:#1a1d2e!important;}
.email-body{color:#3a3f55!important;}
.email-muted{color:#6b7190!important;}
.email-faint{color:#8b91a8!important;}
.email-rule{border-color:#e6e8f2!important;}
.email-chip{background-color:#eef0fb!important;color:#2a378a!important;}
.email-link{color:#3d4fb2!important;}
.email-footer-bg{background-color:#f0f2f8!important;}
.email-cta-text{color:#ffffff!important;}
blockquote{border-left-color:#e6e8f2!important;color:#6b7190!important;}
`;

const DARK_THEME_LOCK = `
:root{color-scheme:dark!important;}
html{background:#12141a!important;}
body{background:transparent!important;color:#e8eaed!important;}
.email-bg{background-color:#0f1115!important;}
.email-card{background-color:#1a1d24!important;border-color:#2d3139!important;}
.email-ink,.email-heading{color:#e8eaed!important;}
.email-body{color:#c4c7c5!important;}
.email-muted{color:#9aa0a6!important;}
.email-faint{color:#80868b!important;}
.email-rule{border-color:#2d3139!important;}
.email-chip{background-color:#252a3a!important;color:#aab4f0!important;}
.email-link{color:#8b9aef!important;}
.email-footer-bg{background-color:#14171e!important;}
.email-cta-text{color:#ffffff!important;}
blockquote{border-left-color:#3c4043!important;color:#9aa0a6!important;}
`;

/** Append last so it beats email @media (prefers-color-scheme) rules inside the iframe. */
function withUiThemeLock(html: string, scheme: "light" | "dark"): string {
  const css = scheme === "dark" ? DARK_THEME_LOCK : LIGHT_THEME_LOCK;
  const lock =
    `<meta name="color-scheme" content="${scheme}">` +
    `<style data-sc-ui-theme>${css}</style>`;

  if (/<\/body>/i.test(html)) {
    return html.replace(/<\/body>/i, `${lock}</body>`);
  }
  if (/<\/html>/i.test(html)) {
    return html.replace(/<\/html>/i, `${lock}</html>`);
  }
  return `${html}${lock}`;
}

export function EmailBodyFrame({
  html,
  text,
  className,
}: {
  html?: string | null;
  text?: string | null;
  className?: string;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState<number | "auto">("auto");
  const uiScheme = useUiColorScheme();
  const hasHtml = Boolean(html && html.trim());

  const srcDoc = useMemo(() => {
    if (!html?.trim()) return "";
    return withUiThemeLock(html, uiScheme);
  }, [html, uiScheme]);

  const plainBlocks = useMemo(
    () => renderPlainBlocks((text || "").trim() || "(empty message)"),
    [text],
  );

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !hasHtml) return;

    let cancelled = false;
    let tries = 0;

    const measure = () => {
      if (cancelled) return;
      try {
        const doc = frame.contentDocument;
        const body = doc?.body;
        const root = doc?.documentElement;
        if (!body || !root) return;

        root.style.height = "auto";
        root.style.minHeight = "0";
        body.style.height = "auto";
        body.style.minHeight = "0";
        body.style.overflow = "hidden";

        const contentHeight = Math.ceil(
          Math.max(
            body.scrollHeight,
            body.offsetHeight,
            ...Array.from(body.children).map((el) => {
              const node = el as HTMLElement;
              return node.offsetTop + node.offsetHeight;
            }),
          ),
        );

        const next = Math.min(Math.max(contentHeight + 4, 80), 1800);
        setHeight((prev) => (prev === next ? prev : next));
      } catch {
        // ignore
      }
    };

    const onLoad = () => {
      measure();
      window.setTimeout(measure, 120);
      window.setTimeout(measure, 400);
    };

    frame.addEventListener("load", onLoad);
    setHeight(120);
    const boot = window.setTimeout(onLoad, 30);
    const poll = window.setInterval(() => {
      tries += 1;
      measure();
      if (tries >= 8) window.clearInterval(poll);
    }, 250);

    return () => {
      cancelled = true;
      frame.removeEventListener("load", onLoad);
      window.clearTimeout(boot);
      window.clearInterval(poll);
    };
  }, [srcDoc, hasHtml]);

  if (hasHtml) {
    return (
      <div
        className={cn(
          "w-full overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-sm)]",
          className,
        )}
      >
        <iframe
          ref={frameRef}
          title="Email message"
          sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin"
          referrerPolicy="no-referrer"
          srcDoc={srcDoc}
          className={cn(
            "block w-full border-0",
            uiScheme === "dark" ? "bg-[#12141a]" : "bg-[#f8f9fb]",
          )}
          style={{ height: height === "auto" ? 160 : height, maxHeight: 1800 }}
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "w-full rounded-2xl border border-line bg-surface p-6 shadow-[var(--shadow-sm)] sm:p-8",
        className,
      )}
    >
      <div className="space-y-3 text-[14px] leading-[1.65] text-ink">
        {plainBlocks.map((block, i) =>
          block.type === "quote" ? (
            <blockquote
              key={i}
              className="rounded-r-xl border-l-[3px] border-line bg-canvas/80 py-2 pl-3.5 pr-3 text-[13px] leading-relaxed text-muted"
            >
              {block.lines.map((line, j) => (
                <span key={j} className="block whitespace-pre-wrap">
                  {line || "\u00a0"}
                </span>
              ))}
            </blockquote>
          ) : (
            <p key={i} className="whitespace-pre-wrap">
              {block.lines.join("\n")}
            </p>
          ),
        )}
      </div>
    </div>
  );
}
