const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "[::1]"]);

function apiOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_API_URL ?? "/api/v1";
  try {
    if (raw.startsWith("/")) {
      if (typeof window !== "undefined") return window.location.origin;
      return process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://127.0.0.1:3002";
    }
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

/** Point stored files at a reachable host when APP_URL / port is stale. */
export function resolveMediaUrl(url?: string | null): string | null {
  if (!url) return null;

  const origin = apiOrigin();
  if (url.startsWith("/storage") && origin) {
    return `${origin}${url}`;
  }

  try {
    const parsed = new URL(url);
    if (!parsed.pathname.includes("/storage/") && !parsed.pathname.startsWith("/storage")) {
      return url;
    }

    // Prefer same-origin /storage proxy when the browser talks to a relative API.
    const apiRaw = process.env.NEXT_PUBLIC_API_URL ?? "/api/v1";
    if (typeof window !== "undefined" && apiRaw.startsWith("/")) {
      const path = parsed.pathname.startsWith("/storage")
        ? `${parsed.pathname}${parsed.search}`
        : `/storage/${parsed.pathname.split("/storage/").pop() ?? ""}${parsed.search}`;
      return `${window.location.origin}${path}`;
    }

    if (!origin || parsed.origin === origin) {
      return url;
    }

    if (LOCAL_HOSTS.has(parsed.hostname)) {
      const path = parsed.pathname.startsWith("/storage")
        ? `${parsed.pathname}${parsed.search}`
        : `/storage/${parsed.pathname.split("/storage/").pop() ?? ""}${parsed.search}`;
      return `${origin}${path}`;
    }

    // Production: absolute Hostinger storage URLs are fine for <img>.
    return url;
  } catch {
    return url;
  }
}

/** Client-side guard before multipart uploads (matches backend 5 MB image cap). */
export function assertUploadableImage(file: File, maxMb = 5): string | null {
  if (!file.type.startsWith("image/")) {
    return "Choose an image file (JPG, PNG, or WebP).";
  }
  if (file.size > maxMb * 1024 * 1024) {
    return `Keep images under ${maxMb} MB.`;
  }
  return null;
}
