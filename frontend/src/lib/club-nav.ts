import {
  IconAttendance,
  IconCertificates,
  IconDocuments,
  IconEmails,
  IconEvents,
  IconHome,
  IconImage,
  IconLetters,
  IconMembers,
  IconProfile,
  IconTemplates,
} from "@/components/icons";
import { sitePaths } from "@/lib/site";

export const clubPrimaryNav = [
  { href: sitePaths.dashboard, label: "Dashboard", icon: IconHome, permission: "workspace.access" as string | null },
  { href: sitePaths.events, label: "Events", icon: IconEvents, permission: "events.view" },
  { href: sitePaths.members, label: "Members", icon: IconMembers, permission: "clubs.view" },
] as const;

export const clubMoreNav = [
  { href: sitePaths.gallery, label: "Gallery", icon: IconImage, permission: "media.upload" },
  { href: sitePaths.emails, label: "Emails", icon: IconEmails, permission: "emails.send" },
  { href: sitePaths.templates, label: "Templates", icon: IconTemplates, permission: "templates.manage" },
  { href: sitePaths.certificates, label: "Certificates", icon: IconCertificates, permission: "certificates.issue" },
  { href: sitePaths.attendance, label: "Attendance", icon: IconAttendance, permission: "attendance.manage" },
  { href: sitePaths.letters, label: "Letters", icon: IconLetters, permission: "letters.view" },
  { href: sitePaths.documents, label: "Documents", icon: IconDocuments, permission: "workspace.access" },
  { href: sitePaths.profile, label: "Club profile", icon: IconProfile, permission: "clubs.update" },
] as const;

export const clubAllNav = [...clubPrimaryNav, ...clubMoreNav];

export function isNavActive(pathname: string, href: string) {
  if (href === sitePaths.dashboard) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Permission required to open a Club OS route. Add new modules here as pages ship. */
export function requiredNavPermission(pathname: string): string | null {
  if (pathname === `${sitePaths.events}/new` || pathname.startsWith(`${sitePaths.events}/new/`)) {
    return "events.create";
  }
  if (/\/dashboard\/events\/\d+\/setup\/?$/.test(pathname)) {
    return "events.update";
  }
  if (pathname === sitePaths.events || pathname.startsWith(`${sitePaths.events}/`)) return "events.view";
  if (pathname === sitePaths.members || pathname.startsWith(`${sitePaths.members}/`)) return "clubs.view";
  if (pathname === sitePaths.gallery || pathname.startsWith(`${sitePaths.gallery}/`)) return "media.upload";
  if (pathname === sitePaths.profile || pathname.startsWith(`${sitePaths.profile}/`)) return "clubs.update";
  if (pathname === sitePaths.emails || pathname.startsWith(`${sitePaths.emails}/`)) return "emails.send";
  if (pathname === sitePaths.templates || pathname.startsWith(`${sitePaths.templates}/`)) return "templates.manage";
  if (pathname === sitePaths.certificates || pathname.startsWith(`${sitePaths.certificates}/`)) {
    return "certificates.issue";
  }
  if (pathname === sitePaths.attendance || pathname.startsWith(`${sitePaths.attendance}/`)) {
    return "attendance.manage";
  }
  if (pathname === sitePaths.letters || pathname.startsWith(`${sitePaths.letters}/`)) return "letters.view";
  if (pathname === sitePaths.documents || pathname.startsWith(`${sitePaths.documents}/`)) return "workspace.access";
  if (pathname === sitePaths.dashboard) return "workspace.access";
  return null;
}
