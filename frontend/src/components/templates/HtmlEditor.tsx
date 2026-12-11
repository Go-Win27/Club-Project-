"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { SegmentedControl } from "@/components/ui";
import { MERGE_TAGS, type TemplateType } from "@/lib/templates";
import { cn } from "@/lib/cn";

function exec(command: string, value?: string) {
  document.execCommand(command, false, value);
}

function Tool({
  label,
  onMouseDown,
  children,
}: {
  label: string;
  onMouseDown: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className="flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-[13px] font-bold text-muted hover:bg-canvas hover:text-ink"
      onMouseDown={(event) => {
        event.preventDefault();
        onMouseDown();
      }}
    >
      {children}
    </button>
  );
}

export function HtmlEditor({
  type,
  value,
  onChange,
  mode,
  onModeChange,
}: {
  type: TemplateType;
  value: string;
  onChange: (html: string) => void;
  mode: "write" | "html";
  onModeChange: (mode: "write" | "html") => void;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const lastLocal = useRef(value);

  useEffect(() => {
    if (mode !== "write" || !surface.current) return;
    if (value === lastLocal.current && surface.current.innerHTML !== "") return;
    surface.current.innerHTML = value || "";
    lastLocal.current = value;
  }, [value, mode]);

  function emitFromSurface() {
    const html = surface.current?.innerHTML ?? "";
    lastLocal.current = html;
    onChange(html);
  }

  function insertTag(key: string) {
    if (mode === "html") {
      onChange(`${value}{{${key}}}`);
      return;
    }
    surface.current?.focus();
    exec("insertText", `{{${key}}}`);
    emitFromSurface();
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white">
      <div className="flex flex-wrap items-center gap-1 border-b border-line bg-canvas/60 px-2 py-1.5">
        <Tool label="Bold" onMouseDown={() => exec("bold")}>
          B
        </Tool>
        <Tool label="Italic" onMouseDown={() => exec("italic")}>
          <span className="italic">I</span>
        </Tool>
        <Tool label="Underline" onMouseDown={() => exec("underline")}>
          <span className="underline">U</span>
        </Tool>
        <span className="mx-1 h-4 w-px bg-line" />
        <Tool label="Bulleted list" onMouseDown={() => exec("insertUnorderedList")}>
          ≡
        </Tool>
        <Tool
          label="Link"
          onMouseDown={() => {
            const href = window.prompt("Link URL", "https://");
            if (href) exec("createLink", href);
          }}
        >
          ↗
        </Tool>
        <div className="ml-auto w-[9.5rem]">
          <SegmentedControl
            value={mode}
            onChange={(id) => onModeChange(id as "write" | "html")}
            items={[
              { id: "write", label: "Write" },
              { id: "html", label: "HTML" },
            ]}
          />
        </div>
      </div>

      {mode === "html" ? (
        <textarea
          className="min-h-56 w-full resize-y bg-white px-4 py-3 font-mono text-[13px] leading-relaxed text-ink outline-none"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          spellCheck={false}
        />
      ) : (
        <div
          ref={surface}
          className="tpl-editor min-h-56 px-4 py-3 text-[15px] leading-relaxed text-ink outline-none"
          contentEditable
          suppressContentEditableWarning
          onInput={emitFromSurface}
          onBlur={emitFromSurface}
        />
      )}

      <div className="flex flex-wrap gap-1.5 border-t border-line bg-canvas/40 px-3 py-2.5">
        <p className="mr-1 self-center text-[11px] font-bold uppercase tracking-[0.08em] text-muted">Insert</p>
        {MERGE_TAGS[type].map((tag) => (
          <button
            key={tag.key}
            type="button"
            className={cn("chip h-7 min-h-7 px-2.5 text-[11px]")}
            onMouseDown={(event) => {
              event.preventDefault();
              insertTag(tag.key);
            }}
          >
            {tag.label}
          </button>
        ))}
      </div>
    </div>
  );
}
