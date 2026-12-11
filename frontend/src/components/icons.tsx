import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 18, className, ...props }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true as const,
    ...props,
  };
}

export function IconHome(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z" />
    </svg>
  );
}

export function IconEvents(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10h17M8 3.5v3M16 3.5v3" />
      <path d="M8 14h3M13 14h3M8 17h3" />
    </svg>
  );
}

export function IconMembers(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M15.2 19a4.2 4.2 0 0 1 5.3-3.7" />
    </svg>
  );
}

export function IconVolunteers(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="7.5" r="2.8" />
      <path d="M6.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" />
      <path d="M8.5 12.5 12 14.5l3.5-2" />
    </svg>
  );
}

export function IconEmails(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
      <path d="m4.5 8 7.5 5.5L19.5 8" />
    </svg>
  );
}

export function IconTemplates(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="4" y="3.5" width="16" height="17" rx="2" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </svg>
  );
}

export function IconCertificates(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="9.5" r="5.5" />
      <path d="m9.2 17.2 1.3 4.3L12 19.8l1.5 1.7 1.3-4.3" />
      <path d="m10 9.5 1.3 1.3L14.2 8" />
    </svg>
  );
}

export function IconAttendance(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M9 11.5 11 13.5 15.5 9" />
      <rect x="3.5" y="4" width="17" height="16" rx="2.5" />
    </svg>
  );
}

export function IconLetters(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M7 4.5h7.5L19 9v10.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5.5a1 1 0 0 1 1-1Z" />
      <path d="M14.5 4.5V9H19M8.5 13h7M8.5 16.5h5" />
    </svg>
  );
}

export function IconMore(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="5" cy="12" r="1.4" fill="currentColor" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" />
      <circle cx="19" cy="12" r="1.4" fill="currentColor" />
    </svg>
  );
}

export function IconMenu(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export function IconProfile(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5 19.5a7 7 0 0 1 14 0" />
    </svg>
  );
}

export function IconTickets(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4.5 8.5A2 2 0 0 0 6.5 6.5h11A2 2 0 0 0 19.5 8.5v2a2 2 0 0 1 0 3v2a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-2a2 2 0 0 1 0-3v-2Z" />
      <path d="M12 7v10" strokeDasharray="2 2" />
    </svg>
  );
}

export function IconClubs(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4 19V9.5L12 4.5l8 5V19" />
      <path d="M9 19v-6h6v6" />
    </svg>
  );
}

export function IconChevron(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m8 10 4 4 4-4" />
    </svg>
  );
}

export function IconQr(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1" />
      <path d="M14 14h2.5v2.5H14zM18.5 14H20v2.5h-1.5zM14 18.5H16V20h-2zM17.2 17.2H20V20h-2.8" />
    </svg>
  );
}

export function IconChart(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4 19.5h16" />
      <path d="M7 16v-4.5M12 16V8M17 16v-7" />
    </svg>
  );
}

export function IconGift(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="4" y="11" width="16" height="9" rx="1.5" />
      <path d="M4 11h16M12 11v9M12 11c-2.2-3.5-6-3.2-6 0M12 11c2.2-3.5 6-3.2 6 0" />
    </svg>
  );
}

export function IconLink(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M9.5 14.5 8 16a3.2 3.2 0 0 1-4.5-4.5L6 9" />
      <path d="M14.5 9.5 16 8a3.2 3.2 0 1 1 4.5 4.5L18 15" />
      <path d="m10 14 4-4" />
    </svg>
  );
}

export function IconCopy(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
      <path d="M6.5 15.5H5.5A2 2 0 0 1 3.5 13.5v-8a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

export function IconCheck(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m5.5 12.5 4 4 9-9" />
    </svg>
  );
}

export function IconPlus(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 5.5v13M5.5 12h13" />
    </svg>
  );
}

export function IconPin(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 21s7-6.2 7-11.2A7 7 0 0 0 5 9.8C5 14.8 12 21 12 21Z" />
      <circle cx="12" cy="9.8" r="2.2" />
    </svg>
  );
}

export function IconExternal(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M14 5.5h4.5V10M18.5 5.5 11 13" />
      <path d="M16.5 14.2v4.3H5.5v-11H9.8" />
    </svg>
  );
}

export function IconSettings(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 4.5v2M12 17.5v2M4.5 12h2M17.5 12h2M6.4 6.4l1.4 1.4M16.2 16.2l1.4 1.4M6.4 17.6l1.4-1.4M16.2 7.8l1.4-1.4" />
    </svg>
  );
}

export function IconSearch(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16.2 16.2 3.3 3.3" />
    </svg>
  );
}

export function IconLogout(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M10 4.5H6.5A2 2 0 0 0 4.5 6.5v11a2 2 0 0 0 2 2H10" />
      <path d="M14 8.5 17.5 12 14 15.5M17.2 12H9.5" />
    </svg>
  );
}

export function IconPanelCollapse(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <path d="M9.5 4.5v15M13.5 10l-2 2 2 2" />
    </svg>
  );
}

export function IconPanelExpand(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <path d="M9.5 4.5v15M12.5 10l2 2-2 2" />
    </svg>
  );
}

export function IconClose(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />
    </svg>
  );
}

export function IconEye(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.6" />
    </svg>
  );
}

export function IconEyeOff(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m4 5 16 14" />
      <path d="M9.5 9.2A3 3 0 0 0 11 14.7" />
      <path d="M14.6 13.4A3 3 0 0 0 12 9.1" />
      <path d="M3 12s2.2-4.4 6.1-5.8M21 12s-2.2 4.4-6.1 5.8" />
      <path d="M17.3 8.4C15.7 7.4 14 6.9 12 6.9c-1.2 0-2.3.2-3.3.5" />
    </svg>
  );
}

export function IconImage(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
      <circle cx="9" cy="10.5" r="1.6" />
      <path d="m7.5 17 3.2-3.4 2.3 2.4 3-3.5 3.5 4.5" />
    </svg>
  );
}

function brand({ size = 18, className, ...props }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "currentColor",
    className,
    "aria-hidden": true as const,
    ...props,
  };
}

export function IconInstagram(props: IconProps) {
  return (
    <svg {...brand(props)}>
      <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10m0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
    </svg>
  );
}

export function IconTwitterX(props: IconProps) {
  return (
    <svg {...brand(props)}>
      <path d="M17.6 3h3.1l-6.8 7.77L22 21h-6.17l-4.82-6.3L5.4 21H2.3l7.27-8.31L2 3h6.33l4.36 5.78Zm-1.08 16.16h1.72L7.55 4.75H5.7Z" />
    </svg>
  );
}

export function IconLinkedin(props: IconProps) {
  return (
    <svg {...brand(props)}>
      <path d="M4.98 3.5A2.48 2.48 0 1 0 5 8.46a2.48 2.48 0 0 0-.02-4.96M3.5 9.25h2.97V20.5H3.5zM9.5 9.25h2.85v1.54h.04c.4-.75 1.37-1.54 2.82-1.54 3.02 0 3.58 1.99 3.58 4.57V20.5h-2.97v-5.8c0-1.38-.02-3.16-1.93-3.16-1.93 0-2.23 1.5-2.23 3.06v5.9H9.5z" />
    </svg>
  );
}

export function IconYoutube(props: IconProps) {
  return (
    <svg {...brand(props)}>
      <path d="M23.5 12.2s-.2-1.63-.9-2.35c-.86-.94-1.82-.95-2.26-1C16.9 8.5 12 8.5 12 8.5h-.01s-4.9 0-8.33.35c-.44.05-1.4.06-2.26 1-.7.72-.9 2.35-.9 2.35S.3 14.1.3 16v.9c0 1.9.2 3.79.2 3.79s.2 1.63.9 2.35c.86.94 2 .91 2.5 1.01 1.82.17 7.1.35 7.1.35s4.91-.01 8.34-.36c.44-.05 1.4-.07 2.26-1 .7-.72.9-2.35.9-2.35s.2-1.88.2-3.78v-.9c0-1.9-.2-3.8-.2-3.8zM9.75 16.85v-6.3l6.02 3.16z" />
    </svg>
  );
}

export function IconDiscord(props: IconProps) {
  return (
    <svg {...brand(props)}>
      <path d="M19.27 5.33A17.4 17.4 0 0 0 15.86 4l-.2.36c1.64.4 2.5.97 2.5.97A12.3 12.3 0 0 0 12 4.5a12.3 12.3 0 0 0-6.16.83s.9-.62 2.64-1.02L8.14 4A17.3 17.3 0 0 0 4.7 5.33C2.27 9.18 1.64 12.93 1.8 16.63A17.6 17.6 0 0 0 6.3 18.9l.7-1.18c-1.2-.45-2.08-1-2.08-1 1.7 1.2 4.12 1.93 7.08 1.97 2.96-.04 5.38-.77 7.08-1.97 0 0-.9.57-2.12 1.02l.7 1.18a17.5 17.5 0 0 0 4.5-2.27c.3-4.18-.52-7.88-2.89-11.32zM8.7 14.5c-.83 0-1.5-.86-1.5-1.92s.66-1.92 1.5-1.92 1.52.86 1.5 1.92c0 1.06-.66 1.92-1.5 1.92m6.6 0c-.84 0-1.5-.86-1.5-1.92s.66-1.92 1.5-1.92 1.5.86 1.5 1.92-.66 1.92-1.5 1.92z" />
    </svg>
  );
}

export function IconWhatsapp(props: IconProps) {
  return (
    <svg {...brand(props)}>
      <path d="M12.04 2C6.5 2 2 6.37 2 11.76c0 1.73.46 3.42 1.34 4.9L2 22l5.5-1.44a10.2 10.2 0 0 0 4.54 1.08h.04c5.54 0 10.04-4.37 10.04-9.76C22.12 6.37 17.58 2 12.04 2m5.85 13.95c-.24.68-1.4 1.26-1.94 1.34-.5.08-1.13.11-1.82-.11-.42-.14-.96-.31-1.65-.61-2.9-1.26-4.8-4.18-4.94-4.37-.14-.2-1.18-1.57-1.18-3 0-1.42.74-2.12 1-2.41.24-.28.54-.35.72-.35h.52c.16 0 .4-.07.62.47.24.58.8 2 .87 2.14.07.14.12.3.02.49-.1.2-.14.31-.28.48-.14.16-.3.37-.42.5-.14.14-.28.29-.12.56.16.28.72 1.18 1.54 1.91 1.06.94 1.95 1.23 2.23 1.37.28.14.44.12.6-.07.16-.2.7-.81.88-1.09.19-.28.37-.23.62-.14.26.1 1.63.77 1.91.91.28.14.46.21.53.33.07.12.07.68-.17 1.36z" />
    </svg>
  );
}

export function IconGithub(props: IconProps) {
  return (
    <svg {...brand(props)}>
      <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.46-1.16-1.11-1.47-1.11-1.47-.9-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.08.63-1.33-2.22-.25-4.56-1.11-4.56-4.95 0-1.1.39-1.99 1.03-2.7-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.03A9.56 9.56 0 0 1 12 6.8c.85 0 1.7.11 2.5.33 1.9-1.3 2.74-1.03 2.74-1.03.55 1.37.2 2.39.1 2.64.64.71 1.03 1.6 1.03 2.7 0 3.85-2.34 4.7-4.57 4.95.36.31.68.92.68 1.86v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2z" />
    </svg>
  );
}

export function IconHandshake(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M8 13.5 5.5 11a2.1 2.1 0 0 1 0-3L8.2 5.3a2.1 2.1 0 0 1 3 0L12.5 6.6" />
      <path d="m16 13.5 2.5-2.5a2.1 2.1 0 0 0 0-3L15.8 5.3a2.1 2.1 0 0 0-3 0L11.5 6.6" />
      <path d="M7.5 14.5 10 17l2-2 2 2 2.5-2.5" />
      <path d="M10 17v2.5M14 17v2.5" />
    </svg>
  );
}

export function IconInvite(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="3.5" y="6" width="17" height="12" rx="2.5" />
      <path d="m4.5 8.5 7.5 5 7.5-5" />
      <path d="M15.5 4.5 17 3l1.5 1.5M18.5 6.2V4" />
    </svg>
  );
}

export function IconSupport(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3" />
      <path d="M12 4v2.5M12 17.5V20M4 12h2.5M17.5 12H20" />
    </svg>
  );
}

export function IconLock(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="5.5" y="10.5" width="13" height="9.5" rx="2" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
      <circle cx="12" cy="15" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SocialMark({ id, size = 16 }: { id: string; size?: number }) {
  switch (id) {
    case "instagram":
      return <IconInstagram size={size} />;
    case "twitter":
      return <IconTwitterX size={size} />;
    case "linkedin":
      return <IconLinkedin size={size} />;
    case "youtube":
      return <IconYoutube size={size} />;
    case "discord":
      return <IconDiscord size={size} />;
    case "whatsapp":
      return <IconWhatsapp size={size} />;
    case "github":
      return <IconGithub size={size} />;
    case "website":
      return <IconLink size={size} />;
    default:
      return <IconExternal size={size} />;
  }
}

export function IconDocuments(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M8 3.5h6.5L19 8v10.5a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-14a1 1 0 0 1 1-1Z" />
      <path d="M14.5 3.5V8H19" />
      <path d="M4.5 7v12.5a1 1 0 0 0 1 1H15" />
      <path d="M10 12h5.5M10 15.5h4" />
    </svg>
  );
}

export function IconFolder(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-10Z" />
    </svg>
  );
}

export function IconCamera(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4 8.5a2 2 0 0 1 2-2h1.8l1.4-2h5.6l1.4 2H18a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8.5Z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

export function IconUpload(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9" />
      <path d="M4.5 15v3.5a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1V15" />
    </svg>
  );
}

export function IconDownload(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 4.5v11M7.5 11l4.5 4.5 4.5-4.5" />
      <path d="M4.5 15v3.5a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1V15" />
    </svg>
  );
}

export function IconTrash(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4.5 7h15M9.5 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2" />
      <path d="M6.5 7l.9 12a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}

export function IconRestore(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" />
      <path d="M4.5 4.5V9H9" />
    </svg>
  );
}
