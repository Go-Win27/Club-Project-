import type { ComponentType, SVGProps } from "react";
import {
  IconAttendance,
  IconCertificates,
  IconChart,
  IconEmails,
  IconEvents,
  IconGift,
  IconLink,
  IconMembers,
  IconQr,
  IconSettings,
  IconTickets,
  IconVolunteers,
} from "@/components/icons";
import { sitePaths } from "@/lib/site";

type IconCmp = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;

export type EventNavItem = {
  href: string;
  label: string;
  permission: string | null;
};

export type EventNavGroup = {
  id: string;
  label: string;
  items: EventNavItem[];
};

export const eventNavGroups: EventNavGroup[] = [
  {
    id: "operate",
    label: "Operate",
    items: [
      { href: "", label: "Overview", permission: "events.view" },
      { href: "/registrations", label: "Registrations", permission: "events.manage_registrations" },
      { href: "/check-in", label: "Check-in", permission: "events.checkin" },
      { href: "/attendance", label: "Attendance", permission: "attendance.manage" },
    ],
  },
  {
    id: "people",
    label: "People",
    items: [
      { href: "/people", label: "People", permission: "events.update" },
      { href: "/volunteers", label: "Volunteers", permission: "events.update" },
      { href: "/invites", label: "Invites", permission: "events.update" },
    ],
  },
  {
    id: "communicate",
    label: "Communicate",
    items: [
      { href: "/emails", label: "Emails", permission: "emails.send" },
      { href: "/certificates", label: "Certificates", permission: "certificates.issue" },
      { href: "/sponsors", label: "Sponsors", permission: "events.update" },
    ],
  },
  {
    id: "results",
    label: "Results",
    items: [
      { href: "/analytics", label: "Analytics", permission: "events.view" },
      { href: "/prizes", label: "Prizes", permission: "events.update" },
    ],
  },
  {
    id: "setup",
    label: "Setup",
    items: [
        { href: "/setup", label: "Setup", permission: "events.update" },
        { href: "/settings", label: "Settings", permission: "events.update" },
      ],
  },
];

export const eventIcons: Record<string, IconCmp> = {
  "": IconEvents,
  "/registrations": IconTickets,
  "/check-in": IconQr,
  "/attendance": IconAttendance,
  "/people": IconMembers,
  "/volunteers": IconVolunteers,
  "/invites": IconLink,
  "/emails": IconEmails,
  "/certificates": IconCertificates,
  "/sponsors": IconGift,
  "/analytics": IconChart,
  "/prizes": IconGift,
  "/setup": IconEvents,
  "/settings": IconSettings,
};

export function eventPath(id: number | string, suffix = "") {
  return `${sitePaths.events}/${id}${suffix}`;
}

export function eventSetupPath(id: number | string, step?: string) {
  const base = `${sitePaths.events}/${id}/setup`;
  return step ? `${base}?step=${encodeURIComponent(step)}` : base;
}

export function isEventNavActive(pathname: string, eventId: string, href: string) {
  const base = eventPath(eventId);
  if (href === "") return pathname === base;
  return pathname === `${base}${href}` || pathname.startsWith(`${base}${href}/`);
}

export function isEventWorkspacePath(pathname: string) {
  return new RegExp(`^${sitePaths.events}/\\d+(?:/|$)`).test(pathname);
}
