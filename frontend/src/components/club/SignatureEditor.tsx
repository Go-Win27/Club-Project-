"use client";

import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import {
  SIGNATURE_STYLES,
  ensureSignatureFonts,
  renderStyledSignaturePng,
  signatureStyleById,
  type SignatureMode,
  type SignatureStyleId,
} from "@/lib/signature-styles";
import { Button, Field, Input } from "@/components/ui";
import { IconImage } from "@/components/icons";

type Props = {
  name: string;
  title: string;
  mode: SignatureMode;
  styleId: SignatureStyleId;
  signatureUrl?: string | null;
  clubName?: string | null;
  collegeName?: string | null;
  busy?: boolean;
  /** Hide the built-in heading when wrapped in a Panel. */
  embedded?: boolean;
  onNameChange: (value: string) => void;
  onTitleChange: (value: string) => void;
  onModeChange: (mode: SignatureMode) => void;
  onStyleChange: (style: SignatureStyleId) => void;
  onUpload: (file: File) => void | Promise<void>;
  onApplyStyled: (file: File, style: SignatureStyleId) => void | Promise<void>;
  onRemove: () => void | Promise<void>;
};

function UploadTile({
  busy,
  filled,
  previewUrl,
  onFile,
}: {
  busy?: boolean;
  filled?: boolean;
  previewUrl?: string | null;
  onFile: (file: File) => void;
}) {
  return (
    <label
      className={cn(
        "flex min-h-[7.5rem] w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed transition",
        filled ? "border-line bg-white" : "border-line bg-canvas/70 hover:border-primary/40 hover:bg-primary-soft/40",
        busy && "pointer-events-none opacity-60",
      )}
    >
      {previewUrl ? (
        <img src={previewUrl} alt="" className="h-full max-h-28 w-full object-contain p-4" />
      ) : (
        <span className="flex flex-col items-center gap-1 px-4 text-center text-muted">
          <IconImage size={18} />
          <span className="text-[12px] font-bold">{busy ? "Uploading…" : "Upload signature image"}</span>
          <span className="text-[11px] font-medium">PNG or JPG · transparent background preferred</span>
        </span>
      )}
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.currentTarget.value = "";
        }}
      />
    </label>
  );
}

export function SignatureEditor({
  name,
  title,
  mode,
  styleId,
  signatureUrl,
  clubName,
  collegeName,
  busy,
  embedded,
  onNameChange,
  onTitleChange,
  onModeChange,
  onStyleChange,
  onUpload,
  onApplyStyled,
  onRemove,
}: Props) {
  const [applying, setApplying] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const style = useMemo(() => signatureStyleById(styleId), [styleId]);
  const previewName = name.trim() || "Your Name";
  const ready = Boolean(signatureUrl && name.trim());

  useEffect(() => {
    void ensureSignatureFonts();
  }, []);

  async function applyStyled() {
    setLocalError(null);
    if (!name.trim()) {
      setLocalError("Enter the signer name first.");
      return;
    }
    setApplying(true);
    try {
      const file = await renderStyledSignaturePng(name, styleId);
      await onApplyStyled(file, styleId);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Could not create signature.");
    } finally {
      setApplying(false);
    }
  }

  const locked = Boolean(busy || applying);

  return (
    <div className="space-y-4">
      {!embedded ? (
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <p className="field-label !mb-0">Official signature</p>
            <p className="mt-1 text-[12px] leading-relaxed text-muted">
              Type a name with a handwriting style, or upload a scanned signature.
            </p>
          </div>
          {signatureUrl ? (
            <button
              type="button"
              className="text-[12px] font-bold text-danger disabled:opacity-50"
              disabled={locked}
              onClick={() => void onRemove()}
            >
              Remove
            </button>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold",
              ready ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800",
            )}
          >
            {ready ? "Ready for letters" : "Not set yet"}
          </span>
          {signatureUrl ? (
            <button
              type="button"
              className="text-[12px] font-bold text-danger disabled:opacity-50"
              disabled={locked}
              onClick={() => void onRemove()}
            >
              Remove signature
            </button>
          ) : null}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(16rem,0.85fr)]">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Signer name" required>
              <Input
                value={name}
                onChange={(e) => onNameChange(e.target.value)}
                placeholder="e.g. Priya Sharma"
                disabled={locked}
              />
            </Field>
            <Field label="Signer title">
              <Input
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
                placeholder="e.g. Club President"
                disabled={locked}
              />
            </Field>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-muted">How to sign</p>
            <div className="inline-flex rounded-full border border-line bg-canvas p-0.5">
              {(
                [
                  { id: "styled" as const, label: "Type name" },
                  { id: "upload" as const, label: "Upload image" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={locked}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-[12px] font-bold transition",
                    mode === opt.id ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink",
                  )}
                  onClick={() => onModeChange(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {mode === "styled" ? (
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">Handwriting style</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {SIGNATURE_STYLES.map((item) => {
                  const selected = item.id === styleId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={locked}
                      onClick={() => onStyleChange(item.id)}
                      className={cn(
                        "rounded-2xl border px-3.5 py-3 text-left transition",
                        selected
                          ? "border-primary bg-primary-soft/50 ring-1 ring-primary/30"
                          : "border-line bg-white hover:border-primary/35",
                      )}
                    >
                      <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted">{item.label}</p>
                      <p
                        className="mt-1.5 truncate text-ink"
                        style={{ fontFamily: item.fontFamily, fontSize: item.previewSize, lineHeight: 1.2 }}
                      >
                        {previewName}
                      </p>
                    </button>
                  );
                })}
              </div>
              <Button
                type="button"
                disabled={locked || !name.trim()}
                loading={applying}
                onClick={() => void applyStyled()}
              >
                {applying ? "Creating…" : signatureUrl ? "Update typed signature" : "Use this signature"}
              </Button>
            </div>
          ) : (
            <UploadTile
              busy={locked}
              filled={Boolean(signatureUrl)}
              previewUrl={signatureUrl}
              onFile={(file) => void onUpload(file)}
            />
          )}

          {localError ? <p className="text-sm text-danger">{localError}</p> : null}
        </div>

        <div className="rounded-2xl border border-line bg-[#f4f6fb] p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">On the letter</p>
            <span className="text-[10px] font-semibold text-muted">Sign-off block</span>
          </div>
          <div className="rounded-xl border border-white/80 bg-white px-4 py-5 shadow-[var(--shadow-sm)]">
            <div className="ml-auto w-full max-w-[12rem] text-left">
              <p className="mb-2 text-[13px] text-ink">Yours faithfully,</p>
              {signatureUrl ? (
                <img
                  src={signatureUrl}
                  alt=""
                  className="mb-1 block max-h-12 max-w-full object-contain object-left-bottom"
                />
              ) : mode === "styled" && name.trim() ? (
                <p
                  className="mb-1 truncate text-ink"
                  style={{ fontFamily: style.fontFamily, fontSize: style.previewSize, lineHeight: 1.15 }}
                >
                  {name.trim()}
                </p>
              ) : (
                <div className="mb-3 mt-5 h-px w-28 bg-[#c5cce8]" />
              )}
              <div className="mb-2 h-px w-full max-w-[10.5rem] bg-[#c5cce8]" />
              <p className="text-[13px] font-bold leading-snug text-ink">{name.trim() || "Signer name"}</p>
              {title.trim() ? <p className="mt-0.5 text-[12px] text-muted">{title.trim()}</p> : null}
              <p className="mt-1 text-[12px] font-semibold text-muted">{clubName || "Club name"}</p>
              {collegeName ? <p className="mt-0.5 text-[11px] text-muted">{collegeName}</p> : null}
            </div>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            This sign-off prints on permission letters and certificates after you apply or upload a signature.
          </p>
        </div>
      </div>
    </div>
  );
}
