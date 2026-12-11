export const CLUB_SOCIAL_KEYS = [
  { id: "instagram", label: "Instagram", placeholder: "@clubhandle" },
  { id: "linkedin", label: "LinkedIn", placeholder: "linkedin.com/company/…" },
  { id: "twitter", label: "X / Twitter", placeholder: "@handle" },
  { id: "youtube", label: "YouTube", placeholder: "@channel" },
  { id: "discord", label: "Discord", placeholder: "Invite link or code" },
  { id: "whatsapp", label: "WhatsApp", placeholder: "Community or chat link" },
] as const;

export const PERSON_SOCIAL_KEYS = [
  { id: "instagram", label: "Instagram" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "twitter", label: "X / Twitter" },
  { id: "youtube", label: "YouTube" },
  { id: "github", label: "GitHub" },
  { id: "website", label: "Website" },
] as const;

export type PersonSocialKey = (typeof PERSON_SOCIAL_KEYS)[number]["id"];

export function emptyPersonSocials(): Record<PersonSocialKey, string> {
  return {
    instagram: "",
    linkedin: "",
    twitter: "",
    youtube: "",
    github: "",
    website: "",
  };
}

export function socialEntries(socials?: Record<string, string | null> | null) {
  if (!socials) return [];
  return PERSON_SOCIAL_KEYS.flatMap((item) => {
    const value = socials[item.id]?.trim();
    if (!value) return [];
    return [{ ...item, value, href: socialHref(item.id, value) }];
  });
}

export function clubSocialEntries(socials?: Record<string, string | null> | null) {
  if (!socials) return [];
  return CLUB_SOCIAL_KEYS.flatMap((item) => {
    const value = socials[item.id]?.trim();
    if (!value) return [];
    return [{ ...item, value, href: socialHref(item.id, value) }];
  });
}

export function socialHref(network: string, value: string): string {
  const raw = value.trim();
  if (!raw) return "";
  if (/^(https?:\/\/|mailto:)/i.test(raw)) return raw;

  const handle = raw.replace(/^@/, "").replace(/^\/+/, "");
  switch (network) {
    case "instagram":
      return `https://instagram.com/${handle}`;
    case "linkedin":
      return handle.includes("linkedin.com")
        ? `https://${handle.replace(/^https?:\/\//, "")}`
        : `https://www.linkedin.com/in/${handle}`;
    case "twitter":
      return `https://x.com/${handle}`;
    case "youtube":
      return handle.includes(".") ? `https://${handle.replace(/^https?:\/\//, "")}` : `https://www.youtube.com/@${handle}`;
    case "github":
      return `https://github.com/${handle}`;
    case "website":
      return `https://${handle.replace(/^https?:\/\//, "")}`;
    case "discord":
      return handle.includes(".") ? `https://${handle.replace(/^https?:\/\//, "")}` : `https://discord.gg/${handle}`;
    case "whatsapp": {
      if (handle.includes(".")) return `https://${handle.replace(/^https?:\/\//, "")}`;
      const digits = handle.replace(/\D/g, "");
      return digits ? `https://wa.me/${digits}` : raw;
    }
    default:
      return raw;
  }
}

export function socialHandle(value: string) {
  const raw = value.trim();
  if (!raw) return "";
  const withoutProtocol = raw.replace(/^https?:\/\//i, "").replace(/^www\./i, "");
  const path = withoutProtocol.split(/[/?#]/).filter(Boolean);
  const last = path[path.length - 1] ?? withoutProtocol;
  const handle = last.replace(/^@/, "").replace(/\/+$/, "");
  if (!handle || handle.includes(".")) return withoutProtocol.replace(/\/+$/, "");
  return `@${handle}`;
}
