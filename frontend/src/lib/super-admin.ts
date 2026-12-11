"use client";

import { api, type ApiSuccess } from "@/lib/api";

export const SUPER_ADMIN_SESSION_KEY = "sc_monitor_unlocked";
export const SUPER_ADMIN_SESSION_PW = "sc_monitor_unlocked_pw";

export function getSuperAdminPassword(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(SUPER_ADMIN_SESSION_PW);
}

export function isSuperAdminUnlocked(): boolean {
  if (typeof window === "undefined") return false;
  return sessionStorage.getItem(SUPER_ADMIN_SESSION_KEY) === "1" && !!getSuperAdminPassword();
}

export function unlockSuperAdmin(password: string) {
  sessionStorage.setItem(SUPER_ADMIN_SESSION_KEY, "1");
  sessionStorage.setItem(SUPER_ADMIN_SESSION_PW, password);
}

export function lockSuperAdmin() {
  sessionStorage.removeItem(SUPER_ADMIN_SESSION_KEY);
  sessionStorage.removeItem(SUPER_ADMIN_SESSION_PW);
}

export function monitorHeaders(password?: string | null): HeadersInit {
  const pw = password ?? getSuperAdminPassword() ?? "";
  return { "X-Monitor-Password": pw };
}

export async function platformApi<T>(
  path: string,
  init: RequestInit & { retries?: number; timeoutMs?: number } = {},
  password?: string | null,
): Promise<T> {
  const headers = {
    ...(init.headers ?? {}),
    ...monitorHeaders(password),
  };
  return api<T>(path.startsWith("/") ? path : `/${path}`, { ...init, headers });
}

export type PlatformOverview = {
  partnerships: Record<string, number>;
  support: Record<string, number>;
};

export async function fetchPlatformOverview(password?: string) {
  return platformApi<ApiSuccess<PlatformOverview>>(
    "/platform/overview",
    // Unlock gate: short timeouts, a few silent retries — shell fail-opens on transient errors.
    { retries: 3, timeoutMs: 8_000 },
    password,
  );
}
