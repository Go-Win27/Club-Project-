export const COVER_IDEAL = {
  width: 1920,
  height: 1080,
  ratio: "16:9",
  maxMb: 5,
  label: "1920 × 1080",
} as const;

export type CoverCategory =
  | "Tech"
  | "Hackathon"
  | "Workshop"
  | "Meetup"
  | "Cultural"
  | "Sports"
  | "Career"
  | "Music";

export type CoverPreset = {
  id: string;
  label: string;
  category: CoverCategory;
  colors: [string, string, ...string[]];
  accent?: string;
  pattern?: "dots" | "grid" | "waves" | "none";
};

export const COVER_CATEGORIES: CoverCategory[] = [
  "Tech",
  "Hackathon",
  "Workshop",
  "Meetup",
  "Cultural",
  "Sports",
  "Career",
  "Music",
];

export const COVER_PRESETS: CoverPreset[] = [
  { id: "tech-indigo", label: "Indigo Pulse", category: "Tech", colors: ["#1a1d2e", "#3d4fb2", "#6b7cff"], pattern: "grid" },
  { id: "tech-midnight", label: "Midnight Code", category: "Tech", colors: ["#0b1220", "#1e3a5f", "#3d4fb2"], pattern: "dots" },
  { id: "tech-cyan", label: "Cyan Circuit", category: "Tech", colors: ["#0f172a", "#0e7490", "#22d3ee"], pattern: "grid" },
  { id: "hack-neon", label: "Neon Arena", category: "Hackathon", colors: ["#111827", "#7c3aed", "#ff66c4"], pattern: "dots", accent: "#fbbf24" },
  { id: "hack-ember", label: "Ember Rush", category: "Hackathon", colors: ["#1c1917", "#9a3412", "#f97316"], pattern: "waves" },
  { id: "hack-voltage", label: "Voltage", category: "Hackathon", colors: ["#020617", "#1d4ed8", "#22d3ee"], pattern: "grid" },
  { id: "work-soft", label: "Soft Focus", category: "Workshop", colors: ["#eef0fb", "#c7d2fe", "#3d4fb2"], pattern: "none" },
  { id: "work-sage", label: "Sage Desk", category: "Workshop", colors: ["#ecfdf5", "#6ee7b7", "#047857"], pattern: "dots" },
  { id: "work-amber", label: "Amber Notes", category: "Workshop", colors: ["#fff7ed", "#fdba74", "#c2410c"], pattern: "none" },
  { id: "meet-sky", label: "Sky Circle", category: "Meetup", colors: ["#0c4a6e", "#0284c7", "#7dd3fc"], pattern: "waves" },
  { id: "meet-lilac", label: "Lilac Room", category: "Meetup", colors: ["#2e1065", "#7c3aed", "#c4b5fd"], pattern: "dots" },
  { id: "meet-slate", label: "Slate Social", category: "Meetup", colors: ["#1e293b", "#475569", "#94a3b8"], pattern: "grid" },
  { id: "cult-fest", label: "Fest Lights", category: "Cultural", colors: ["#4c0519", "#be123c", "#fb7185"], pattern: "dots", accent: "#fbbf24" },
  { id: "cult-marigold", label: "Marigold", category: "Cultural", colors: ["#7c2d12", "#ea580c", "#fbbf24"], pattern: "waves" },
  { id: "cult-royale", label: "Royale", category: "Cultural", colors: ["#312e81", "#7c3aed", "#f472b6"], pattern: "none" },
  { id: "sport-field", label: "Field Day", category: "Sports", colors: ["#14532d", "#16a34a", "#86efac"], pattern: "grid" },
  { id: "sport-court", label: "Court Heat", category: "Sports", colors: ["#1e3a8a", "#2563eb", "#f97316"], pattern: "dots" },
  { id: "sport-track", label: "Track Night", category: "Sports", colors: ["#111827", "#374151", "#ef4444"], pattern: "waves" },
  { id: "career-navy", label: "Career Navy", category: "Career", colors: ["#0f172a", "#1e40af", "#93c5fd"], pattern: "grid" },
  { id: "career-clean", label: "Clean Pitch", category: "Career", colors: ["#f8fafc", "#cbd5e1", "#334155"], pattern: "none" },
  { id: "career-growth", label: "Growth Path", category: "Career", colors: ["#052e16", "#15803d", "#4ade80"], pattern: "dots" },
  { id: "music-stage", label: "Stage Glow", category: "Music", colors: ["#18181b", "#7e22ce", "#f43f5e"], pattern: "waves", accent: "#fbbf24" },
  { id: "music-vinyl", label: "Vinyl Night", category: "Music", colors: ["#0c0a09", "#44403c", "#a8a29e"], pattern: "dots" },
  { id: "music-pop", label: "Pop Wave", category: "Music", colors: ["#831843", "#db2777", "#67e8f9"], pattern: "waves" },
];

const CATEGORY_KEYWORDS: Record<CoverCategory, string[]> = {
  Tech: ["tech", "coding", "dev", "ai", "ml", "software", "web", "app", "iot"],
  Hackathon: ["hack", "hackathon", "buildathon", "makeathon", "codefest"],
  Workshop: ["workshop", "session", "training", "bootcamp", "masterclass", "tutorial"],
  Meetup: ["meetup", "networking", "hangout", "community", "mixer"],
  Cultural: ["cultural", "fest", "dance", "drama", "art", "literature", "freshers"],
  Sports: ["sport", "sports", "match", "tournament", "cricket", "football", "athletics"],
  Career: ["career", "placement", "internship", "job", "recruit", "resume", "interview"],
  Music: ["music", "concert", "band", "dj", "sing", "open mic", "battle of bands"],
};

export function suggestCoverCategory(title?: string | null): CoverCategory {
  const hay = (title ?? "").toLowerCase();
  for (const category of COVER_CATEGORIES) {
    if (CATEGORY_KEYWORDS[category].some((kw) => hay.includes(kw))) return category;
  }
  return "Tech";
}

export function presetsForCategory(category: CoverCategory | "All"): CoverPreset[] {
  if (category === "All") return COVER_PRESETS;
  return COVER_PRESETS.filter((p) => p.category === category);
}

export function presetById(id?: string | null): CoverPreset | null {
  if (!id) return null;
  return COVER_PRESETS.find((preset) => preset.id === id) ?? null;
}

export function eventCoverVisual(event: { cover_url?: string | null; cover_preset?: string | null }) {
  const preset = presetById(event.cover_preset);
  if (preset) return { kind: "preset" as const, preset };
  if (event.cover_url) return { kind: "image" as const, url: event.cover_url };
  return { kind: "none" as const };
}

export function presetCss(preset: CoverPreset): string {
  const stops = preset.colors.join(", ");
  return `linear-gradient(135deg, ${stops})`;
}

/** Render a preset to a JPEG file for upload or download. */
export async function renderCoverPreset(
  preset: CoverPreset,
  options?: {
    title?: string;
    clubName?: string;
    date?: string;
    venue?: string;
    size?: "wide" | "square";
  },
): Promise<File> {
  const size = options?.size ?? "wide";
  const width = size === "square" ? 1080 : COVER_IDEAL.width;
  const height = size === "square" ? 1080 : COVER_IDEAL.height;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const gradient = ctx.createLinearGradient(0, 0, width, height);
  preset.colors.forEach((color, index) => {
    gradient.addColorStop(index / Math.max(preset.colors.length - 1, 1), color);
  });
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  if (preset.pattern === "dots") {
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    for (let y = 40; y < height; y += 56) {
      for (let x = 40; x < width; x += 56) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (preset.pattern === "grid") {
    ctx.strokeStyle = "rgba(255,255,255,0.07)";
    ctx.lineWidth = 2;
    for (let x = 0; x < width; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 80) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  } else if (preset.pattern === "waves") {
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const baseY = height * 0.35 + i * 70;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 20) {
        const y = baseY + Math.sin(x / 120 + i) * 28;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  if (preset.accent) {
    ctx.fillStyle = preset.accent;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(width * 0.85, height * 0.22, size === "square" ? 120 : 160, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  const vignette = ctx.createLinearGradient(0, height * 0.45, 0, height);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  const titleSize = size === "square" ? 56 : 72;
  const metaSize = size === "square" ? 28 : 36;
  let baseline = height - (size === "square" ? 120 : 160);

  if (options?.title) {
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 ${titleSize}px Plus Jakarta Sans, system-ui, sans-serif`;
    ctx.fillText(truncate(options.title, size === "square" ? 28 : 36), 96, baseline);
    baseline += metaSize + 12;
  }

  const meta = [options?.date, options?.venue].filter(Boolean).join("  ·  ");
  if (meta) {
    ctx.fillStyle = "rgba(255,255,255,0.86)";
    ctx.font = `600 ${Math.round(metaSize * 0.85)}px Plus Jakarta Sans, system-ui, sans-serif`;
    ctx.fillText(truncate(meta, 48), 96, baseline);
    baseline += metaSize;
  }

  if (options?.clubName) {
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.font = `600 ${metaSize}px Plus Jakarta Sans, system-ui, sans-serif`;
    ctx.fillText(truncate(options.clubName, 40), 96, size === "square" ? height - 72 : height - 100);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b && b.size > 0) {
        resolve(b);
        return;
      }
      try {
        const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
        const bytes = atob(dataUrl.split(",")[1] ?? "");
        const buffer = new Uint8Array(bytes.length);
        for (let i = 0; i < bytes.length; i += 1) buffer[i] = bytes.charCodeAt(i);
        resolve(new Blob([buffer], { type: "image/jpeg" }));
      } catch (err) {
        reject(err instanceof Error ? err : new Error("Failed to export cover"));
      }
    }, "image/jpeg", 0.92);
  });

  const suffix = size === "square" ? "square" : "cover";
  return new File([blob], `${preset.id}-${suffix}.jpg`, { type: blob.type || "image/jpeg" });
}

function truncate(value: string, max: number) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

export async function readImageMeta(file: File): Promise<{ width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read image"));
      el.src = url;
    });
    return { width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}
