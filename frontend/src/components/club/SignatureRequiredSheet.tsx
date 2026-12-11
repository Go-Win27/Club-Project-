"use client";

import { Button, Sheet } from "@/components/ui";
import { sitePaths } from "@/lib/site";
import { cn } from "@/lib/cn";

type Props = {
  open: boolean;
  onClose: () => void;
  /** What the user was trying to do (letter send, certificate, etc.). */
  context?: "letter" | "certificate" | "general";
};

const COPY = {
  letter: {
    title: "Add a signature to send",
    body: "Permission letters need the club president or leader signature on the sign-off line before faculty can receive them.",
  },
  certificate: {
    title: "Add a signature for certificates",
    body: "Certificates look more official with an authorised signatory. Add a typed or uploaded signature once — it applies to all certificates.",
  },
  general: {
    title: "Add your club signature",
    body: "Type a name with a handwriting style, or upload a scanned signature. It appears on permission letters and certificates.",
  },
} as const;

export function SignatureRequiredSheet({ open, onClose, context = "general" }: Props) {
  const copy = COPY[context];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={copy.title}
      subtitle={copy.body}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Not now
          </Button>
          <Button href={sitePaths.profileSignature}>Add signature</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-primary-soft/70 via-white to-canvas p-4 sm:p-5">
          <div className="flex items-start gap-3.5">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-[1.35rem] font-semibold text-primary shadow-sm ring-1 ring-primary/15"
              aria-hidden
            >
              ✎
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="text-[14px] font-extrabold tracking-tight text-ink">Takes about a minute</p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                Choose <span className="font-semibold text-ink">Type name</span> for handwriting styles, or{" "}
                <span className="font-semibold text-ink">Upload image</span> for a scanned sign. Add the signer name
                so it prints under the signature.
              </p>
            </div>
          </div>
        </div>

        <ol className="space-y-2.5">
          {[
            "Open club branding",
            "Type a signature style or upload an image",
            "Save — then come back and send",
          ].map((step, i) => (
            <li key={step} className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[11px] font-extrabold text-primary">
                {i + 1}
              </span>
              <p className="pt-0.5 text-[13px] font-semibold text-ink">{step}</p>
            </li>
          ))}
        </ol>
      </div>
    </Sheet>
  );
}

/** Compact callout with a direct path to set up the signature. */
export function SignatureSetupBanner({
  className,
  onRequestSetup,
}: {
  className?: string;
  onRequestSetup?: () => void;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/90 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        <p className="text-[13px] font-extrabold text-amber-950">Signature needed to send letters</p>
        <p className="mt-0.5 text-[12px] leading-relaxed text-amber-900/80">
          Add a typed or uploaded president/leader signature once — it appears on every permission letter.
        </p>
      </div>
      {onRequestSetup ? (
        <Button size="sm" className="shrink-0" onClick={onRequestSetup}>
          Add signature
        </Button>
      ) : (
        <Button size="sm" className="shrink-0" href={sitePaths.profileSignature}>
          Add signature
        </Button>
      )}
    </div>
  );
}
