/**
 * Turn phone-camera photos of paper pages into one compact PDF, in the browser.
 *
 * - Respects EXIF rotation (portrait phone shots stay upright).
 * - Downscales to ~150 dpi A4 and re-encodes as JPEG so a 10-page scan stays a few MB.
 * - Light "paper" enhancement (contrast/brightness) where the browser supports canvas filters.
 */

const MAX_EDGE_PX = 1754; // A4 long edge at ~150 dpi — sharp enough to read and print.
const JPEG_QUALITY = 0.72;
const A4 = { w: 210, h: 297 }; // mm

type Decoded = { source: CanvasImageSource; width: number; height: number; close: () => void };

async function decode(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // Fall through to <img> (older Safari).
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error(`Could not read “${file.name}”. Take the photo again or use JPG/PNG.`);
  }
}

async function toJpeg(file: File, enhance: boolean) {
  const image = await decode(file);
  try {
    const scale = Math.min(1, MAX_EDGE_PX / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser cannot prepare the scan. Upload the photos as images instead.");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    if (enhance && "filter" in ctx) {
      ctx.filter = "contrast(1.18) brightness(1.04) saturate(0.9)";
    }
    ctx.drawImage(image.source, 0, 0, width, height);

    return { dataUrl: canvas.toDataURL("image/jpeg", JPEG_QUALITY), width, height };
  } finally {
    image.close();
  }
}

export async function imagesToPdf(
  pages: File[],
  title: string,
  { enhance = true, onProgress }: { enhance?: boolean; onProgress?: (done: number, total: number) => void } = {},
): Promise<File> {
  if (pages.length === 0) throw new Error("Add at least one page.");

  const { jsPDF } = await import("jspdf");
  let pdf: InstanceType<typeof jsPDF> | null = null;

  for (let i = 0; i < pages.length; i += 1) {
    const { dataUrl, width, height } = await toJpeg(pages[i], enhance);
    const landscape = width > height;
    const pageW = landscape ? A4.h : A4.w;
    const pageH = landscape ? A4.w : A4.h;

    if (!pdf) {
      pdf = new jsPDF({ orientation: landscape ? "landscape" : "portrait", unit: "mm", format: "a4", compress: true });
    } else {
      pdf.addPage("a4", landscape ? "landscape" : "portrait");
    }

    // Fit the photo inside the page, centred, keeping its aspect ratio.
    const fit = Math.min(pageW / width, pageH / height);
    const drawW = width * fit;
    const drawH = height * fit;
    pdf.addImage(dataUrl, "JPEG", (pageW - drawW) / 2, (pageH - drawH) / 2, drawW, drawH, undefined, "FAST");

    onProgress?.(i + 1, pages.length);
  }

  const blob = pdf!.output("blob");
  const safe = title.trim().replace(/[\\/:*?"<>|]+/g, "").slice(0, 80) || "Scanned document";
  return new File([blob], `${safe}.pdf`, { type: "application/pdf", lastModified: Date.now() });
}
