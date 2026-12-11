import { sitePaths } from "@/lib/site";
import type { EventItem } from "@/lib/api";

export const EVENT_SETUP_STEPS = [
  {
    id: "details",
    label: "Details",
    required: true,
    eyebrow: "Step 1 of 8",
    title: "What are you hosting?",
    body: "Name the event, set when and where, then pick how people register. You can polish copy later.",
  },
  {
    id: "banner",
    label: "Banner",
    required: false,
    eyebrow: "Step 2 of 8",
    title: "Give it a cover",
    body: "Generate a free 16:9 banner from a preset, reuse a saved cover, or upload your own. No AI.",
  },
  {
    id: "announce",
    label: "Announce",
    required: false,
    eyebrow: "Step 3 of 8",
    title: "Who should hear first?",
    body: "Email club members, a shortlist, or extra addresses when you go live. Skip if you will share the link yourself.",
  },
  {
    id: "people",
    label: "Guests",
    required: false,
    eyebrow: "Step 4 of 8",
    title: "Who’s on stage?",
    body: "Add speakers, guests, or judges. We’ll email them when the event goes live if you include an address.",
  },
  {
    id: "team",
    label: "Team",
    required: false,
    eyebrow: "Step 5 of 8",
    title: "Who’s running it?",
    body: "Pick club members for the event team, assign volunteers, or copy an invite link for people not in the club yet.",
  },
  {
    id: "rewards",
    label: "Rewards",
    required: false,
    eyebrow: "Step 6 of 8",
    title: "Prizes, certificates & sponsors",
    body: "Ranked prizes, certificates, and partner logos for certificates and the public page.",
  },
  {
    id: "preview",
    label: "Preview",
    required: true,
    eyebrow: "Step 7 of 8",
    title: "Does this look right?",
    body: "This is close to the public page. Jump back to fix anything before you launch.",
  },
  {
    id: "launch",
    label: "Launch",
    required: true,
    eyebrow: "Step 8 of 8",
    title: "Go live or wait",
    body: "Start now, keep the scheduled time, or save the draft and come back.",
  },
] as const;

export type EventSetupStepId = (typeof EVENT_SETUP_STEPS)[number]["id"];

export function isEventSetupStep(value: string | null | undefined): value is EventSetupStepId {
  return EVENT_SETUP_STEPS.some((step) => step.id === value);
}

export function isEventSetupPath(pathname: string) {
  if (pathname === `${sitePaths.events}/new` || pathname.startsWith(`${sitePaths.events}/new/`)) return true;
  return /\/dashboard\/events\/\d+\/setup\/?$/.test(pathname);
}

export function stepIndex(id: EventSetupStepId) {
  return EVENT_SETUP_STEPS.findIndex((step) => step.id === id);
}

export function stepAfter(id: EventSetupStepId): EventSetupStepId | null {
  const index = stepIndex(id);
  return EVENT_SETUP_STEPS[index + 1]?.id ?? null;
}

export function stepBefore(id: EventSetupStepId): EventSetupStepId | null {
  const index = stepIndex(id);
  return EVENT_SETUP_STEPS[index - 1]?.id ?? null;
}

export function checklistJump(id: string): EventSetupStepId {
  if (id === "cover") return "banner";
  if (id === "staff") return "team";
  if (id === "certs") return "rewards";
  return "details";
}

export function inferSetupStep(event: EventItem | null): EventSetupStepId {
  if (!event) return "details";
  const needsVenue = event.location_type !== "online";
  if (!event.title || !event.starts_at || !event.ends_at || (needsVenue && !event.venue)) return "details";
  if ((event.location_type === "online" || event.location_type === "hybrid") && !event.has_online_link) return "details";
  if (!event.cover_url && !event.cover_preset) return "banner";
  if (!event.people?.length) return "announce";
  if (!event.staff?.length) return "team";
  if (!event.prizes?.length && !event.certificates_enabled) return "rewards";
  return "preview";
}
