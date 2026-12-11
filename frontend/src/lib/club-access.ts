export const WORKSPACE_ACCESS = "workspace.access";

export type AccessPreset = "club_member" | "club_admin" | "custom" | "club_owner";

export type AccessPermission = {
  key: string;
  label: string;
  hint?: string;
};

export type AccessGroup = {
  id: string;
  label: string;
  description?: string;
  permissions: AccessPermission[];
};

export type AccessCatalog = {
  groups: AccessGroup[];
  presets: {
    id: string;
    label: string;
    description: string;
    permissions: string[] | null;
  }[];
};

export const defaultAccessCatalog: AccessCatalog = {
  groups: [
    {
      id: "workspace",
      label: "Club dashboard",
      description: "Required to sign in as Club Leader and open Club OS.",
      permissions: [
        {
          key: WORKSPACE_ACCESS,
          label: "Open club dashboard",
          hint: "Without this, they stay on student login.",
        },
      ],
    },
    {
      id: "events",
      label: "Events",
      permissions: [
        { key: "events.view", label: "View events" },
        { key: "events.create", label: "Create events" },
        { key: "events.update", label: "Edit events" },
        { key: "events.delete", label: "Delete events" },
        { key: "events.manage_registrations", label: "Manage registrations" },
        { key: "events.checkin", label: "Check-in attendees" },
      ],
    },
    {
      id: "members",
      label: "Members",
      permissions: [
        { key: "clubs.view", label: "View members" },
        { key: "clubs.manage_members", label: "Manage members & roles" },
        { key: "members.invite", label: "Invite members", hint: "Create invite links and email them." },
      ],
    },
    {
      id: "club",
      label: "Club profile",
      permissions: [
        { key: "clubs.update", label: "Edit club profile" },
        { key: "media.upload", label: "Upload media" },
      ],
    },
    {
      id: "communications",
      label: "Communications",
      permissions: [
        { key: "emails.send", label: "Send emails" },
        { key: "notifications.send", label: "Send notifications" },
        { key: "templates.manage", label: "Manage templates" },
        { key: "letters.view", label: "View letters" },
        { key: "letters.create", label: "Create letters" },
        { key: "letters.send", label: "Send letters" },
      ],
    },
    {
      id: "operations",
      label: "Operations",
      permissions: [
        { key: "certificates.issue", label: "Issue certificates" },
        { key: "attendance.manage", label: "Manage attendance" },
        { key: "reports.view", label: "View reports" },
      ],
    },
    {
      id: "documents",
      label: "Documents",
      description: "Every member can view and upload. This adds full control.",
      permissions: [
        {
          key: "documents.manage",
          label: "Manage documents",
          hint: "Create folders, edit or delete any file, see admin-only files, and empty the trash.",
        },
      ],
    },
  ],
  presets: [
    {
      id: "club_member",
      label: "Member",
      description: "Listed on the club. Student login only — no Club OS.",
      permissions: [],
    },
    {
      id: "club_admin",
      label: "Admin",
      description: "Full Club OS except deleting the club.",
      permissions: null,
    },
    {
      id: "custom",
      label: "Custom",
      description: "Pick modules: create events, check-in, emails, and more.",
      permissions: null,
    },
  ],
};

const IMPLIES: Record<string, string[]> = {
  "events.create": ["events.view", WORKSPACE_ACCESS],
  "events.update": ["events.view", WORKSPACE_ACCESS],
  "events.delete": ["events.view", WORKSPACE_ACCESS],
  "events.manage_registrations": ["events.view", WORKSPACE_ACCESS],
  "events.checkin": ["events.view", WORKSPACE_ACCESS],
  "clubs.manage_members": ["clubs.view", WORKSPACE_ACCESS],
  "members.invite": ["clubs.view", WORKSPACE_ACCESS],
  "clubs.update": [WORKSPACE_ACCESS],
  "emails.send": [WORKSPACE_ACCESS],
  "notifications.send": [WORKSPACE_ACCESS],
  "templates.manage": [WORKSPACE_ACCESS],
  "certificates.issue": [WORKSPACE_ACCESS],
  "attendance.manage": [WORKSPACE_ACCESS],
  "media.upload": [WORKSPACE_ACCESS],
  "reports.view": [WORKSPACE_ACCESS],
  "letters.view": [WORKSPACE_ACCESS],
  "letters.create": ["letters.view", WORKSPACE_ACCESS],
  "letters.send": ["letters.view", WORKSPACE_ACCESS],
  "events.view": [WORKSPACE_ACCESS],
  "clubs.view": [WORKSPACE_ACCESS],
};

export function expandAccess(keys: string[]) {
  const set = new Set(keys);
  let changed = true;
  while (changed) {
    changed = false;
    for (const key of [...set]) {
      for (const needed of IMPLIES[key] ?? []) {
        if (!set.has(needed)) {
          set.add(needed);
          changed = true;
        }
      }
    }
  }
  return [...set];
}

export function toggleAccess(keys: string[], key: string, on: boolean) {
  if (on) return expandAccess([...keys, key]);
  const next = new Set(keys);
  next.delete(key);
  for (const [perm, needs] of Object.entries(IMPLIES)) {
    if (needs.includes(key)) next.delete(perm);
  }
  return [...next];
}

export function canOpenClubOs(payload: { club?: unknown; roles?: string[]; permissions?: string[] }) {
  if (!payload.club) return false;
  if ((payload.permissions ?? []).includes(WORKSPACE_ACCESS)) return true;
  return (payload.roles ?? []).some((role) =>
    ["club_owner", "club_admin", "platform_admin"].includes(role),
  );
}

export function accessLabel(preset?: string | null, title?: string | null) {
  if (title) return title;
  if (preset === "club_owner") return "Owner";
  if (preset === "club_admin") return "Admin";
  if (preset === "custom") return "Staff";
  return "Member";
}
