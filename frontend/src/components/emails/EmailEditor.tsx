import { useState } from "react";
import type { EmailTheme } from "@/lib/api";
import { EMAIL_ACCENTS, EMAIL_MERGE_TAGS, emptyEmailTheme, normalizeEmailTheme } from "@/lib/email-theme";
import { CheckRow, Field, Input, SegmentedControl, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";

type FocusField = "eyebrow" | "heading" | "intro" | "body" | "cta_label" | "cta_url" | "html";

export function EmailEditor({
  theme,
  bodyHtml,
  mode,
  onThemeChange,
  onBodyHtmlChange,
  onModeChange,
}: {
  theme: EmailTheme;
  bodyHtml: string;
  mode: "visual" | "html";
  onThemeChange: (theme: EmailTheme) => void;
  onBodyHtmlChange: (html: string) => void;
  onModeChange: (mode: "visual" | "html") => void;
}) {
  const [focus, setFocus] = useState<FocusField>("heading");
  const current = normalizeEmailTheme(theme);

  function patch(partial: Partial<EmailTheme>) {
    onThemeChange({ ...current, ...partial });
  }

  function insertTag(id: string) {
    const token = `{{${id}}}`;
    if (mode === "html") {
      onBodyHtmlChange(`${bodyHtml}${bodyHtml ? " " : ""}${token}`);
      return;
    }
    if (focus === "html") {
      patch({ heading: `${current.heading}${token}` });
      return;
    }
    const value = current[focus] ?? "";
    patch({ [focus]: `${value}${value ? " " : ""}${token}` });
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedControl
          items={[
            { id: "visual", label: "Write" },
            { id: "html", label: "HTML" },
          ]}
          value={mode}
          onChange={(id) => onModeChange(id as "visual" | "html")}
        />
        {mode === "html" && !theme.heading && !theme.body ? (
          <button
            type="button"
            className="text-[12px] font-semibold text-primary"
            onClick={() => {
              onThemeChange(emptyEmailTheme());
              onModeChange("visual");
            }}
          >
            Switch to guided editor
          </button>
        ) : null}
      </div>

      <div>
        <p className="field-label">Theme color</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {EMAIL_ACCENTS.map((accent) => {
            const active = current.accent === accent.value;
            return (
              <button
                key={accent.id}
                type="button"
                onClick={() => patch({ accent: accent.value })}
                className={cn(
                  "flex h-8 items-center gap-2 rounded-full border px-2.5 text-[12px] font-semibold",
                  active ? "border-primary bg-primary-soft text-primary" : "border-line bg-white text-muted hover:text-ink",
                )}
              >
                <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: accent.value }} />
                {accent.label}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className="field-label">Insert a field</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {EMAIL_MERGE_TAGS.map((tag) => (
            <button
              key={tag.id}
              type="button"
              title={tag.hint}
              onClick={() => insertTag(tag.id)}
              className="rounded-full border border-line bg-canvas px-2.5 py-1 text-[11px] font-bold text-ink hover:border-primary/40 hover:bg-primary-soft"
            >
              {tag.label}
            </button>
          ))}
        </div>
      </div>

      {mode === "visual" ? (
        <>
          <Field label="Eyebrow" hint="Small line above the title, e.g. You have registered for">
            <Input
              value={current.eyebrow ?? ""}
              placeholder="You have registered for"
              onFocus={() => setFocus("eyebrow")}
              onChange={(e) => patch({ eyebrow: e.target.value })}
            />
          </Field>
          <Field label="Title">
            <Input
              value={current.heading}
              placeholder="{{event_name}}"
              onFocus={() => setFocus("heading")}
              onChange={(e) => patch({ heading: e.target.value })}
            />
          </Field>
          <Field label="Opening" hint="Keep this to one short sentence.">
            <Textarea
              className="min-h-16"
              value={current.intro}
              placeholder="We're looking forward to seeing you..."
              onFocus={() => setFocus("intro")}
              onChange={(e) => patch({ intro: e.target.value })}
            />
          </Field>
          <CheckRow checked={current.show_details} onChange={(checked) => patch({ show_details: checked })}>
            Include date & venue block
          </CheckRow>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Button label">
              <Input
                value={current.cta_label}
                placeholder="Event page"
                onFocus={() => setFocus("cta_label")}
                onChange={(e) => patch({ cta_label: e.target.value })}
              />
            </Field>
            <Field label="Button link">
              <Input
                value={current.cta_url}
                placeholder="{{event_url}}"
                onFocus={() => setFocus("cta_url")}
                onChange={(e) => patch({ cta_url: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Link label">
              <Input
                value={current.secondary_label ?? ""}
                placeholder="Click to join:"
                onChange={(e) => patch({ secondary_label: e.target.value })}
              />
            </Field>
            <Field label="Link URL">
              <Input
                value={current.secondary_url ?? ""}
                placeholder="{{ticket_url}}"
                onChange={(e) => patch({ secondary_url: e.target.value })}
              />
            </Field>
          </div>
        </>
      ) : (
        <Field label="Body HTML" hint="Club logo, name, and footer wrap this automatically when the email is sent.">
          <Textarea
            className="min-h-56 font-mono text-[13px]"
            value={bodyHtml}
            onFocus={() => setFocus("html")}
            onChange={(e) => onBodyHtmlChange(e.target.value)}
          />
        </Field>
      )}
    </div>
  );
}
