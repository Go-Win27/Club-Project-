/** Handwritten-style fonts for typed club signatures (rendered to PNG for PDFs). */

export type SignatureStyleId = "elegant" | "classic" | "flowing" | "modern" | "casual";

export type SignatureMode = "styled" | "upload";

export type SignatureStyle = {
  id: SignatureStyleId;
  label: string;
  fontFamily: string;
  /** Google Fonts family query segment */
  googleFamily: string;
  /** CSS size for live previews */
  previewSize: string;
  /** Canvas draw size in px */
  canvasSize: number;
};

export const SIGNATURE_STYLES: SignatureStyle[] = [
  {
    id: "elegant",
    label: "Elegant",
    fontFamily: '"Great Vibes", cursive',
    googleFamily: "Great+Vibes",
    previewSize: "1.85rem",
    canvasSize: 64,
  },
  {
    id: "classic",
    label: "Classic",
    fontFamily: '"Allura", cursive',
    googleFamily: "Allura",
    previewSize: "1.9rem",
    canvasSize: 66,
  },
  {
    id: "flowing",
    label: "Flowing",
    fontFamily: '"Dancing Script", cursive',
    googleFamily: "Dancing+Script:wght@600;700",
    previewSize: "1.7rem",
    canvasSize: 58,
  },
  {
    id: "modern",
    label: "Modern",
    fontFamily: '"Sacramento", cursive',
    googleFamily: "Sacramento",
    previewSize: "1.95rem",
    canvasSize: 68,
  },
  {
    id: "casual",
    label: "Casual",
    fontFamily: '"Satisfy", cursive',
    googleFamily: "Satisfy",
    previewSize: "1.65rem",
    canvasSize: 56,
  },
];

export function signatureStyleById(id?: string | null): SignatureStyle {
  return SIGNATURE_STYLES.find((s) => s.id === id) ?? SIGNATURE_STYLES[0];
}

const FONT_HREF =
  "https://fonts.googleapis.com/css2?" +
  SIGNATURE_STYLES.map((s) => `family=${s.googleFamily}`).join("&") +
  "&display=swap";

let fontsPromise: Promise<void> | null = null;

/** Load Google handwriting fonts once (needed for canvas rendering). */
export function ensureSignatureFonts(): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  if (fontsPromise) return fontsPromise;

  fontsPromise = (async () => {
    const existing = document.getElementById("sc-signature-fonts");
    if (!existing) {
      const link = document.createElement("link");
      link.id = "sc-signature-fonts";
      link.rel = "stylesheet";
      link.href = FONT_HREF;
      document.head.appendChild(link);
    }

    await Promise.all(
      SIGNATURE_STYLES.map(async (style) => {
        try {
          await document.fonts.load(`${style.canvasSize}px ${style.fontFamily}`);
        } catch {
          /* font may still render after stylesheet loads */
        }
      }),
    );
    await document.fonts.ready;
  })();

  return fontsPromise;
}

/** Rasterize a typed name into a transparent PNG for letters/certificates. */
export async function renderStyledSignaturePng(
  name: string,
  styleId?: string | null,
): Promise<File> {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error("Enter a signer name to create a signature.");
  }

  const style = signatureStyleById(styleId);
  await ensureSignatureFonts();

  const font = `${style.canvasSize}px ${style.fontFamily}`;
  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) throw new Error("Could not prepare signature canvas.");
  measure.font = font;
  const metrics = measure.measureText(trimmed);
  const textWidth = Math.ceil(metrics.width);
  const ascent = Math.ceil(metrics.actualBoundingBoxAscent || style.canvasSize * 0.8);
  const descent = Math.ceil(metrics.actualBoundingBoxDescent || style.canvasSize * 0.3);

  const padX = 16;
  const padY = 12;
  const width = Math.max(textWidth + padX * 2, 120);
  const height = Math.max(ascent + descent + padY * 2, 48);

  const canvas = document.createElement("canvas");
  const scale = 2;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw signature.");

  ctx.scale(scale, scale);
  ctx.clearRect(0, 0, width, height);
  ctx.font = font;
  ctx.fillStyle = "#1a1d2e";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(trimmed, padX, padY + ascent);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not export signature."))), "image/png");
  });

  const safe = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "signature";
  return new File([blob], `signature-${safe}.png`, { type: "image/png" });
}

export function clubHasSignature(club?: {
  signature_url?: string | null;
  signature_name?: string | null;
} | null): boolean {
  return Boolean(club?.signature_url) && Boolean(club?.signature_name?.trim());
}
