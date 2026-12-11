"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AuthPayload, Club, User } from "@/lib/api";

type AuthState = {
  token: string | null;
  user: User | null;
  club: Club | null;
  clubs: Club[];
  roles: string[];
  permissions: string[];
  /** False until localStorage rehydration finishes — avoid login redirects before this. */
  _hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  setSession: (payload: AuthPayload) => void;
  setClub: (club: Club | null) => void;
  applyClubSwitch: (payload: AuthPayload) => void;
  clearSession: () => void;
  hasPermission: (permission: string) => boolean;
  hasClub: () => boolean;
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      club: null,
      clubs: [],
      roles: [],
      permissions: [],
      _hasHydrated: false,
      setHasHydrated: (value) => set({ _hasHydrated: value }),
      setSession: (payload) =>
        set({
          // Keep existing token when /auth/me returns token: null
          token: payload.token ?? get().token,
          user: payload.user,
          club: payload.club ?? payload.clubs?.[0] ?? get().club,
          clubs: payload.clubs ?? get().clubs,
          roles: payload.roles ?? [],
          permissions: payload.permissions ?? [],
        }),
      setClub: (club) => set({ club }),
      applyClubSwitch: (payload: AuthPayload) =>
        set({
          club: payload.club ?? get().club,
          clubs: payload.clubs ?? get().clubs,
          roles: payload.roles ?? get().roles,
          permissions: payload.permissions ?? get().permissions,
          user: payload.user ?? get().user,
        }),
      clearSession: () =>
        set({
          token: null,
          user: null,
          club: null,
          clubs: [],
          roles: [],
          permissions: [],
        }),
      hasPermission: (permission) => get().permissions.includes(permission),
      hasClub: () => Boolean(get().club),
    }),
    {
      name: "scc-auth",
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        club: state.club,
        clubs: state.clubs,
        roles: state.roles,
        permissions: state.permissions,
      }),
      onRehydrateStorage: () => (state, error) => {
        if (error) {
          console.error("Failed to restore auth session", error);
        }
        // Use the rehydrated state API — do not reference useAuthStore here
        // (it is still being initialized when sync hydrate runs).
        state?.setHasHydrated(true);
      },
    },
  ),
);

// Cover async hydrate / error paths where the finish callback may lack state.
if (typeof window !== "undefined") {
  const markHydrated = () => useAuthStore.setState({ _hasHydrated: true });
  useAuthStore.persist.onFinishHydration(markHydrated);
  if (useAuthStore.persist.hasHydrated()) {
    markHydrated();
  }
}
