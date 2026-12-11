import type { VaultDocumentKind } from "@/lib/api";

export function formatBytes(bytes?: number | null) {
  const value = Number(bytes ?? 0);
  if (!Number.isFinite(value) || value <= 0) return "0 KB";
  if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`;
  if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(value < 10 * 1024 * 1024 ? 1 : 0)} MB`;
  return `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** Indian academic year (June → May), e.g. "2026-27". */
export function academicYearFor(date = new Date()) {
  const year = date.getFullYear();
  const start = date.getMonth() >= 5 ? year : year - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

/** Current year first, then the previous few, merged with any years already used. */
export function academicYearOptions(used: string[] = [], back = 5) {
  const start = Number(academicYearFor().slice(0, 4));
  const generated = Array.from({ length: back + 1 }, (_, i) => {
    const s = start - i;
    return `${s}-${String((s + 1) % 100).padStart(2, "0")}`;
  });
  return Array.from(new Set([...generated, ...used])).sort().reverse();
}

export function kindLabel(kind: VaultDocumentKind, extension?: string) {
  if (kind === "pdf") return "PDF";
  if (kind === "image") return "Image";
  if (extension) return extension.toUpperCase();
  return "File";
}

export const KIND_STYLES: Record<VaultDocumentKind, string> = {
  pdf: "bg-red-50 text-red-700",
  image: "bg-sky-50 text-sky-700",
  office: "bg-emerald-50 text-emerald-700",
  other: "bg-canvas text-muted",
};

export function titleFromFilename(name: string) {
  return name.replace(/\.[a-z0-9]{1,5}$/i, "").replace(/[_]+/g, " ").trim() || "Untitled document";
}

export function parseTags(input: string) {
  return Array.from(
    new Set(
      input
        .split(",")
        .map((tag) => tag.trim().replace(/^#/, "").toLowerCase())
        .filter((tag) => tag.length > 0 && tag.length <= 30),
    ),
  ).slice(0, 10);
}
