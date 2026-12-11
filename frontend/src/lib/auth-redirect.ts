import type { AuthPayload } from "@/lib/api";
import { canOpenClubOs } from "@/lib/club-access";
import { sitePaths } from "@/lib/site";

export function hasClubWorkspace(payload: {
  club?: AuthPayload["club"];
  roles?: string[];
  permissions?: string[];
}) {
  return canOpenClubOs(payload);
}

/** Same-origin app path only — must start with `/`, never `//` or a scheme. */
export function safeAppPath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const path = raw.trim();
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  if (path.includes("://") || path.includes("\\")) return null;
  return path;
}

export function loginHref(opts?: { next?: string; mode?: "student" | "club" }) {
  const base =
    opts?.mode === "club"
      ? sitePaths.loginClub
      : opts?.mode === "student"
        ? sitePaths.loginStudent
        : sitePaths.login;
  const next = opts?.next ? safeAppPath(opts.next) : null;
  if (!next) return base;
  return `${base}?next=${encodeURIComponent(next)}`;
}

export function destinationAfterSession(payload: {
  club?: AuthPayload["club"];
  roles?: string[];
  permissions?: string[];
}) {
  return canOpenClubOs(payload) ? sitePaths.dashboard : sitePaths.me;
}

export function destinationAfterLogin(
  payload: {
    club?: AuthPayload["club"];
    roles?: string[];
    permissions?: string[];
  },
  preferred: "student" | "club" = "student",
) {
  if (preferred === "club" && canOpenClubOs(payload)) return sitePaths.dashboard;
  if (preferred === "student") return sitePaths.me;
  return destinationAfterSession(payload);
}
