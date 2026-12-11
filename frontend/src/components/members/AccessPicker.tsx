"use client";

import type { AccessCatalog, AccessPreset } from "@/lib/club-access";
import { defaultAccessCatalog, expandAccess, toggleAccess, WORKSPACE_ACCESS } from "@/lib/club-access";
import { cn } from "@/lib/cn";

const PRESET_COPY: Record<string, { label: string; hint: string }> = {
  club_member: { label: "Member", hint: "Student login only — tickets and memberships." },
  club_admin: { label: "Admin", hint: "Full Club OS, except deleting the club." },
  custom: { label: "Custom", hint: "Pick modules: events, emails, check-in…" },
};

export function AccessPicker({
  catalog = defaultAccessCatalog,
  preset,
  permissions,
  onPreset,
  onPermissions,
  locked = false,
}: {
  catalog?: AccessCatalog;
  preset: AccessPreset;
  permissions: string[];
  onPreset: (preset: AccessPreset) => void;
  onPermissions: (permissions: string[]) => void;
  locked?: boolean;
}) {
  const presets = catalog.presets.filter((item) => item.id !== "club_owner");
  const showMatrix = preset === "custom";
  const checked = new Set(permissions);

  return (
    <div className="grid gap-4">
      <div>
        <p className="field-label">Access</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {presets.map((item) => {
            const active = preset === item.id;
            const copy = PRESET_COPY[item.id] ?? { label: item.label, hint: item.description };
            return (
              <button
                key={item.id}
                type="button"
                disabled={locked}
                onClick={() => {
                  onPreset(item.id as AccessPreset);
                  if (item.id === "club_member") onPermissions([]);
                  if (item.id === "custom" && permissions.length === 0) onPermissions([WORKSPACE_ACCESS]);
                }}
                className={cn(
                  "rounded-2xl border px-3.5 py-3 text-left transition",
                  active
                    ? "border-primary/40 bg-primary-soft text-primary shadow-[var(--shadow-sm)]"
                    : "border-line bg-white text-ink hover:border-primary/25",
                  locked && "opacity-60",
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold tracking-tight">{copy.label}</span>
                  <span
                    className={cn(
                      "flex h-4 w-4 items-center justify-center rounded-full border",
                      active ? "border-primary bg-primary" : "border-line bg-white",
                    )}
                  >
                    {active ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
                  </span>
                </span>
                <span className={cn("mt-1.5 block text-[12px] leading-snug", active ? "text-primary/80" : "text-muted")}>
                  {copy.hint}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {preset === "club_member" ? (
        <p className="rounded-2xl border border-primary/20 bg-primary-soft px-3.5 py-3 text-[13px] leading-relaxed font-medium text-primary">
          They stay on student login. Grant Admin or Custom if they should open Club OS.
        </p>
      ) : null}

      {preset === "club_admin" ? (
        <div className="rounded-2xl border border-line bg-canvas/70 px-3.5 py-3">
          <p className="text-[13px] font-bold text-ink">Includes every Club OS module</p>
          <p className="mt-0.5 text-[12px] leading-snug text-muted">Except permanently deleting the club.</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {catalog.groups.map((group) => (
              <span
                key={group.id}
                className="inline-flex h-7 items-center rounded-lg bg-white px-2.5 text-[11px] font-semibold text-ink ring-1 ring-line"
              >
                {group.label}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {showMatrix ? (
        <div className="grid gap-2.5">
          {catalog.groups.map((group) => {
            const keys = group.permissions.map((item) => item.key);
            const onCount = keys.filter((key) => checked.has(key)).length;
            const allOn = onCount === keys.length && keys.length > 0;

            return (
              <div key={group.id} className="overflow-hidden rounded-2xl border border-line bg-white">
                <div className="flex items-start justify-between gap-3 border-b border-line/80 bg-canvas/50 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[13px] font-extrabold text-ink">{group.label}</p>
                    {group.description ? <p className="mt-0.5 text-[12px] leading-snug text-muted">{group.description}</p> : null}
                  </div>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      let next = permissions;
                      for (const key of keys) next = toggleAccess(next, key, !allOn);
                      onPermissions(allOn ? next : expandAccess(next));
                    }}
                    className="shrink-0 text-[12px] font-bold text-primary hover:underline disabled:opacity-50"
                  >
                    {allOn ? "Clear" : "All"}
                  </button>
                </div>
                <div className="grid gap-0.5 p-1.5">
                  {group.permissions.map((permission) => {
                    const on = checked.has(permission.key);
                    return (
                      <label
                        key={permission.key}
                        className={cn(
                          "flex cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2 text-sm",
                          locked ? "cursor-default text-muted" : "text-ink hover:bg-canvas",
                        )}
                      >
                        <input
                          type="checkbox"
                          className="mt-0.5 h-4 w-4 shrink-0 rounded accent-primary"
                          checked={on}
                          disabled={locked}
                          onChange={(e) => {
                            if (locked) return;
                            onPermissions(toggleAccess(permissions, permission.key, e.target.checked));
                          }}
                        />
                        <span>
                          <span className="block font-semibold leading-tight">{permission.label}</span>
                          {permission.hint ? (
                            <span className="mt-0.5 block text-[12px] leading-snug text-muted">{permission.hint}</span>
                          ) : null}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
